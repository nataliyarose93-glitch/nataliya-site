import { ampsText, TOPOLOGY_NAME, type Plan } from './power.ts'

/**
 * The supply as the home page draws it. A block lights up as its levels are passed.
 * `high`: on the mains or bus side. `low`: on the isolated output side. `support`: everything else.
 */
export type SupplyBlock = {
  id: string
  name: string
  role: string
  zone: 'high' | 'low' | 'support'
  /** Not usual at the chosen power. Its levels and stars still count. */
  spare?: boolean
}

/** As built for a few kilowatts, which is what the levels teach. `supplyAt` adapts it to other powers. */
export const SUPPLY_BLOCKS = [
  { id: 'filter', name: '输入滤波', role: '挡住噪声', zone: 'high' },
  { id: 'pfc', name: 'PFC', role: '电流跟着电压走', zone: 'high' },
  { id: 'bus', name: '母线电容', role: '约 400 V', zone: 'high' },
  { id: 'bridge', name: '全桥 LLC', role: '软开关', zone: 'high' },
  { id: 'transformer', name: '变压器', role: '降压和隔离', zone: 'high' },
  { id: 'rectifier', name: '同步整流', role: '把电流变回直流', zone: 'low' },
  { id: 'spec', name: '规格', role: '要做成什么样', zone: 'support' },
  { id: 'aux', name: '辅助电源', role: '给控制供电，输入接高压', zone: 'support' },
  { id: 'drive', name: '栅极驱动', role: '推动功率管，也在高压侧', zone: 'support' },
  { id: 'control', name: '控制环路', role: '稳住输出', zone: 'support' },
  { id: 'protection', name: '保护', role: '出事先关断', zone: 'support' },
  { id: 'board', name: '电路板与散热', role: '装得下，不过热', zone: 'support' },
  { id: 'bench', name: '验收台', role: '证明它合格', zone: 'support' },
] as const satisfies SupplyBlock[]

export type BlockId = (typeof SUPPLY_BLOCKS)[number]['id']

const SWITCHES = { 1: '一只开关', 2: '两只开关', 4: '四只开关' }

/** One module of the supply. Always the same blocks, so no star ever goes missing. No plan: nothing is picked yet. */
export function supplyAt(plan: Plan | null): SupplyBlock[] {
  const changes: Partial<Record<BlockId, Partial<SupplyBlock>>> = {}
  if (!plan) {
    changes.pfc = { role: '几路？' }
    changes.bridge = { name: '隔离变换', role: '几只开关？' }
    changes.rectifier = { name: '整流', role: '多大电流？' }
  } else {
    changes.pfc = { role: plan.phases === 2 ? '两路错开' : '一路' }
    changes.bridge = { name: TOPOLOGY_NAME[plan.topology], role: SWITCHES[plan.switches] }
    changes.rectifier = {
      name: plan.diodes ? '二极管整流' : '同步整流',
      role: `${plan.modules > 1 ? '每台 ' : ''}${ampsText(plan.moduleAmps)}`,
    }
    changes.board = { role: plan.fan ? '装得下，用风扇吹' : '装得下，靠外壳散热' }
  }
  // The flyback level normally teaches the auxiliary supply. In a small supply that circuit is the main one,
  // and a winding on its transformer feeds the control.
  if (plan?.topology === 'flyback') {
    changes.aux = { name: '反激', role: SWITCHES[plan.switches], zone: 'high' }
    changes.bridge = { name: '桥式变换', role: '功率更大才用', zone: 'support', spare: true }
    changes.transformer = { role: '存能和隔离' }
  }
  const blocks = SUPPLY_BLOCKS.map((block): SupplyBlock => ({ ...block, ...changes[block.id] }))
  if (plan?.topology !== 'flyback') return blocks
  const flyback = blocks.find((b) => b.id === 'aux')!
  return blocks.flatMap((b) => (b === flyback ? [] : b.id === 'bus' ? [b, flyback] : [b]))
}
