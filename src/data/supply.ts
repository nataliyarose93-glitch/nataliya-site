import { EXAMPLE } from './example'

/**
 * The example supply as the home page draws it. A block lights up as its levels are passed.
 * `high`: on the mains or bus side. `low`: on the isolated output side. `support`: everything else.
 */
export type SupplyBlock = { id: string; name: string; role: string; zone: 'high' | 'low' | 'support' }

export const SUPPLY_BLOCKS = [
  { id: 'filter', name: '输入滤波', role: '挡住噪声', zone: 'high' },
  { id: 'pfc', name: 'PFC', role: '电流跟着电压走', zone: 'high' },
  { id: 'bus', name: '母线电容', role: EXAMPLE.bus, zone: 'high' },
  { id: 'bridge', name: '全桥 LLC', role: '软开关', zone: 'high' },
  { id: 'transformer', name: '变压器', role: '降压和隔离', zone: 'high' },
  { id: 'rectifier', name: '同步整流', role: EXAMPLE.outputAmps, zone: 'low' },
  { id: 'spec', name: '规格', role: '要做成什么样', zone: 'support' },
  { id: 'aux', name: '辅助电源', role: '给控制供电，输入接高压', zone: 'support' },
  { id: 'drive', name: '栅极驱动', role: '推动功率管，也在高压侧', zone: 'support' },
  { id: 'control', name: '控制环路', role: '稳住输出', zone: 'support' },
  { id: 'protection', name: '保护', role: '出事先关断', zone: 'support' },
  { id: 'board', name: '电路板与散热', role: '装得下，不过热', zone: 'support' },
  { id: 'bench', name: '验收台', role: '证明它合格', zone: 'support' },
] as const satisfies SupplyBlock[]

export type BlockId = (typeof SUPPLY_BLOCKS)[number]['id']
