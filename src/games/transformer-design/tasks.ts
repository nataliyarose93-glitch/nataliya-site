import { CORE, coreLoss, DESIGN_MM, gapFor, magnetizing, REQUIRED_MM, saturates, wind, type Layer } from './physics.ts'

/** What the player can change, and the order in which the finished part is checked. No React. */

export type Design = { order: Layer[]; paper: number; gap: number }
export type Control = 'turns' | 'gap' | 'order' | 'paper'
export type Task = {
  start: Design
  controls: Control[]
  /** Most heat, in W. */
  heat?: number
  /** Leakage inductance, in µH. */
  leak?: [number, number]
  /** Magnetising inductance, in µH. */
  magnetizing?: [number, number]
}
/** `slim` meets the requirement with nothing to spare: sent back, but not a lost round. */
export type Fault = 'thin' | 'slim' | 'full' | 'saturated' | 'core' | 'copper' | 'beside' | 'gapSmall' | 'gapLarge' | 'leakLow' | 'leakHigh'
export type Check = { name: string; fault?: Fault }

export const NAMES: Record<Layer, string> = { p: '原', s: '副' }
export const layers = (text: string) => [...text] as Layer[]
export const plain = (turns: number) => layers('p'.repeat(turns) + 's'.repeat(turns))
export const ROOM_MM = CORE.window.depth * 1000

/** Air gaps in mm that give 125 µH with one to four turns. */
export const GAPS = [0, 1, 2, 3, 4].map((turns) => (turns ? gapFor(turns, 125e-6) : 0))

export function measure({ order, paper, gap }: Design) {
  const turns = order.length / 2
  const henry = magnetizing(turns, gap)
  const coil = wind(order, paper, henry)
  const core = coreLoss(turns)
  return { coil, core, heat: core + coil.copper, leak: coil.leakage * 1e6, magnetizing: henry * 1e6, depth: coil.depth * 1000 }
}

const outside = (value: number, [lo, hi]: [number, number], low: Fault, high: Fault) => (value < lo ? low : value > hi ? high : undefined)

const insulation = (paper: number): Fault | undefined => (paper < REQUIRED_MM - 1e-9 ? 'thin' : paper < DESIGN_MM - 1e-9 ? 'slim' : undefined)

/** Foil against the centre leg sits in the field of the gap. That heat is not in `measure`, so no reading of the watts excuses it. */
export const foilAtGap = ({ order }: Design) => order[0] === 's'

/** Insulation comes first and always counts, whatever the task asks for. */
export function inspect(design: Design, task: Task): Check[] {
  const m = measure(design)
  const checks: Check[] = [
    { name: '层间绝缘', fault: insulation(design.paper) },
    { name: '尺寸', fault: m.depth > ROOM_MM + 1e-9 ? 'full' : undefined },
  ]
  if (task.heat !== undefined) {
    const hot = m.heat > task.heat ? (m.core > m.coil.copper ? 'core' : 'copper') : foilAtGap(design) ? 'beside' : undefined
    checks.push({ name: '发热', fault: saturates(design.order.length / 2) ? 'saturated' : hot })
  }
  if (task.magnetizing) checks.push({ name: '电感', fault: outside(m.magnetizing, task.magnetizing, 'gapLarge', 'gapSmall') })
  if (task.leak) checks.push({ name: '漏感', fault: outside(m.leak, task.leak, 'leakLow', 'leakHigh') })
  return checks
}

export const passes = (design: Design, task: Task) => inspect(design, task).every((c) => !c.fault)

export function orders(turns: number): Layer[][] {
  const grow = (p: number, s: number): string[] =>
    p + s === 0 ? [''] : [...(p ? grow(p - 1, s).map((o) => `p${o}`) : []), ...(s ? grow(p, s - 1).map((o) => `s${o}`) : [])]
  return grow(turns, turns).map(layers)
}

export const TURNS: Task[] = [
  { start: { order: plain(1), paper: DESIGN_MM, gap: GAPS[1] }, controls: ['turns'], heat: 26 },
  { start: { order: plain(3), paper: DESIGN_MM, gap: 0.5 }, controls: ['gap'], magnetizing: [115, 135] },
]
export const ARRANGE: Task[] = [
  { start: { order: plain(3), paper: DESIGN_MM, gap: GAPS[3] }, controls: ['order'], heat: 16 },
  { start: { order: plain(4), paper: DESIGN_MM, gap: GAPS[4] }, controls: ['order'], heat: 25, leak: [5, 6] },
]
export const INSULATE: Task[] = [
  { start: { order: layers('pspspsps'), paper: 0.1, gap: GAPS[4] }, controls: ['order', 'paper'], heat: 17 },
  { start: { order: plain(4), paper: DESIGN_MM, gap: GAPS[4] }, controls: ['order', 'paper'], heat: 26, leak: [7, 8] },
]

