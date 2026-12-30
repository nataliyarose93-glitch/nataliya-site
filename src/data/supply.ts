import { ampsText, TOPOLOGY_NAME, type Plan } from './power.ts'

/**
 * The supply as the home page draws it. A block lights up as its levels are passed.
 * `high`: on the mains or bus side. `low`: on the isolated output side. `support`: everything else.
 */
export type SupplyBlock = {
  id: string
  name: string
  role: string
  /** One plain sentence, shown when the visitor opens this part. */
  does: string
  zone: 'high' | 'low' | 'support'
  /** Not usual at the chosen power. Its levels and stars still count. */
  spare?: boolean
}

/** As built for a few kilowatts, which is what the levels teach. `supplyAt` adapts it to other powers. */
export const SUPPLY_BLOCKS = [
  { id: 'filter', name: '输入滤波', role: '挡住噪声', does: '挡住开关产生的噪声，不让它跑回市电。', zone: 'high' },
  { id: 'pfc', name: 'PFC', role: '电流跟着电压走', does: '让市电电流跟着电压走，同时把电压升到约 400 V。', zone: 'high' },
  { id: 'bus', name: '母线电容', role: '约 400 V', does: '先把电存一下，填平市电的起伏。断电以后，里面仍可能有高压。', zone: 'high' },
  { id: 'bridge', name: '全桥 LLC', role: '软开关', does: '把直流切成来回变的电，这样才能过变压器。', zone: 'high' },
  { id: 'transformer', name: '变压器', role: '降压和隔离', does: '把电压降下来，也把高压和输出隔开。', zone: 'high' },
  { id: 'rectifier', name: '同步整流', role: '把电流变回直流', does: '把变压器送来的电变回直流。', zone: 'low' },
  { id: 'spec', name: '规格', role: '要做成什么样', does: '先说清楚要做成什么样，后面都照它来。', zone: 'support' },
  { id: 'aux', name: '辅助电源', role: '给控制供电，输入接高压', does: '从高压取一点电，给控制和驱动用。输入也接着高压。', zone: 'support' },
  { id: 'drive', name: '栅极驱动', role: '推动功率管，也在高压侧', does: '推动功率管快速开和关。它也在高压侧。', zone: 'support' },
  { id: 'control', name: '控制环路', role: '稳住输出', does: '盯着输出电压，随时调整，让它稳住。', zone: 'support' },
  { id: 'protection', name: '保护', role: '出事先关断', does: '电流、电压或温度不对，马上关断。', zone: 'support' },
  { id: 'board', name: '电路板与散热', role: '装得下，不过热', does: '把零件排好，把热带走。', zone: 'support' },
  { id: 'bench', name: '验收台', role: '证明它合格', does: '用测试证明它合格。', zone: 'support' },
] as const satisfies SupplyBlock[]

export type BlockId = (typeof SUPPLY_BLOCKS)[number]['id']

const SWITCHES = { 1: '一只开关', 2: '两只开关', 4: '四只开关' }

/** One module of the supply. Always the same blocks, so no star ever goes missing. */
export function supplyAt(plan: Plan): SupplyBlock[] {
  const changes: Partial<Record<BlockId, Partial<SupplyBlock>>> = {
    pfc: { role: plan.phases === 2 ? '两路错开' : '一路' },
    bridge: { name: TOPOLOGY_NAME[plan.topology], role: SWITCHES[plan.switches] },
    rectifier: {
      name: plan.diodes ? '二极管整流' : '同步整流',
      role: `${plan.modules > 1 ? '每台 ' : ''}${ampsText(plan.moduleAmps)}`,
    },
    board: { role: plan.fan ? '装得下，用风扇吹' : '装得下，靠外壳散热' },
  }
  // The flyback level normally teaches the auxiliary supply. In a small supply that circuit is the main one,
  // and a winding on its transformer feeds the control.
  if (plan.topology === 'flyback') {
    changes.aux = {
      name: '反激',
      role: SWITCHES[plan.switches],
      does: '开关接通时把能量存进变压器，断开时再送到输出。',
      zone: 'high',
    }
    changes.bridge = { name: '桥式变换', role: '功率更大才用', does: '功率更大时，用它代替反激。', zone: 'support', spare: true }
    changes.transformer = { role: '存能和隔离', does: '先存下能量，再送到输出，也把高压和输出隔开。' }
  }
  const blocks = SUPPLY_BLOCKS.map((block): SupplyBlock => ({ ...block, ...changes[block.id] }))
  if (plan.topology !== 'flyback') return blocks
  const flyback = blocks.find((b) => b.id === 'aux')!
  return blocks.flatMap((b) => (b === flyback ? [] : b.id === 'bus' ? [b, flyback] : [b]))
}
