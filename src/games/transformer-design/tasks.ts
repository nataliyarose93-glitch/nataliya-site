import {
  boundaries, CORE, coreLoss, DESIGN_MM, gapFor, leftOver, magnetizing, REQUIRED_MM, saturates, TANK_HENRY, topOf, wind, type Layer,
} from './physics.ts'

/** What the player can change, and the order in which the finished part is checked. No React. */

export type Design = { order: Layer[]; paper: number; gap: number }
export type Task = {
  /** Most heat, in W. */
  heat?: number
  /** The coil outside, in µH. The leakage has to make up the rest. */
  outside?: number
  /** How many layers high the hill is that gives this leakage. */
  hill?: number
  /** Current left in the primary when the switches open, in A. */
  left?: [number, number]
}
/** `slim` meets the requirement with nothing to spare: sent back, but not a lost round. */
export type Fault = 'thin' | 'slim' | 'full' | 'saturated' | 'core' | 'copper' | 'beside' | 'gapSmall' | 'gapLarge' | 'leakLow' | 'leakHigh'
export type Check = { name: string; fault?: Fault }

export const NAMES: Record<Layer, string> = { p: '原', s: '副' }
export const layers = (text: string) => [...text] as Layer[]
export const plain = (turns: number) => layers('p'.repeat(turns) + 's'.repeat(turns))
export const mixed = (turns: number) => layers('ps'.repeat(turns))
export const ROOM_MM = CORE.window.depth * 1000

/** Air gaps in mm that give 125 µH with one to four turns. */
export const GAPS = [0, 1, 2, 3, 4].map((turns) => (turns ? gapFor(turns, 125e-6) : 0))
export const TURNS_RANGE = { min: 1, max: 4 }
export const GAP_RANGE = { min: 0.3, max: 3, step: 0.1 }
export const PAPER_RANGE = { min: 0.1, max: 1.2, step: 0.1 }

export const turnsOf = ({ order }: Pick<Design, 'order'>) => order.length / 2

export function measure({ order, paper, gap }: Design) {
  const turns = order.length / 2
  const henry = magnetizing(turns, gap)
  const coil = wind(order, paper, henry)
  const core = coreLoss(turns)
  return {
    coil, core, heat: core + coil.copper, leak: coil.leakage * 1e6, depth: coil.depth * 1000,
    left: leftOver(turns, gap), top: topOf(order), meets: boundaries(order),
  }
}

/** The resonant coil in all, and how far it may be off, in µH. */
export const TANK_UH = TANK_HENRY * 1e6
export const TANK_SLACK = 1
/** The leakage that goes with a coil outside. */
export const leakGoal = (outside: number): [number, number] => [TANK_UH - TANK_SLACK - outside, TANK_UH + TANK_SLACK - outside]

const beyond = (value: number, [lo, hi]: [number, number], low: Fault, high: Fault) => (value < lo ? low : value > hi ? high : undefined)

const insulation = (paper: number): Fault | undefined => (paper < REQUIRED_MM - 1e-9 ? 'thin' : paper < DESIGN_MM - 1e-9 ? 'slim' : undefined)

/** Foil against the centre leg sits in the field of the gap. That heat is not in `measure`, so no reading of the watts excuses it. */
export const foilAtGap = ({ order }: Design) => order[0] === 's'
export const tooThick = (depth: number) => depth > ROOM_MM + 1e-9

/** Insulation comes first and always counts, whatever the task asks for. */
export function inspect(design: Design, task: Task): Check[] {
  const m = measure(design)
  const checks: Check[] = [
    { name: '层间绝缘', fault: insulation(design.paper) },
    { name: '尺寸', fault: tooThick(m.depth) ? 'full' : undefined },
  ]
  if (task.heat !== undefined) {
    const hot = m.heat > task.heat ? (m.core > m.coil.copper ? 'core' : 'copper') : foilAtGap(design) ? 'beside' : undefined
    checks.push({ name: '发热', fault: saturates(turnsOf(design)) ? 'saturated' : hot })
  }
  if (task.left) checks.push({ name: '电流', fault: beyond(m.left, task.left, 'gapSmall', 'gapLarge') })
  if (task.outside !== undefined) checks.push({ name: '漏感', fault: beyond(m.leak, leakGoal(task.outside), 'leakLow', 'leakHigh') })
  return checks
}
export const faultOf = (design: Design, task: Task) => inspect(design, task).find((c) => c.fault)?.fault
export const passes = (design: Design, task: Task) => !faultOf(design, task)

export function orders(turns: number): Layer[][] {
  const grow = (p: number, s: number): string[] =>
    p + s === 0 ? [''] : [...(p ? grow(p - 1, s).map((o) => `p${o}`) : []), ...(s ? grow(p, s - 1).map((o) => `s${o}`) : [])]
  return grow(turns, turns).map(layers)
}

/* —— The tasks, each with the design it starts from —— */

export type Job = { task: Task; start: Design }
const at = (order: Layer[], gap = GAPS[order.length / 2], paper = DESIGN_MM): Design => ({ order, gap, paper })

export const TURNS_JOB: Job = { task: { heat: 26 }, start: at(plain(4)) }
export const GAP_JOB: Job = { task: { left: [6.5, 9] }, start: at(plain(3), 0.5) }
export const COOL_JOB: Job = { task: { heat: 16 }, start: at(plain(3)) }
export const LEAK_JOB: Job = { task: { heat: 20, outside: 21, hill: 2 }, start: at(plain(4)) }
export const PAPER_JOB: Job = { task: { heat: 17 }, start: at(mixed(4), GAPS[4], 0.1) }

/**
 * The last job: another coil outside, and nothing to see until the part is sent in. Another try gets the other
 * one. Each asks for a hill of a certain height, and most orders of that height that fit will do.
 */
export const LAST_JOBS: Job[] = [
  { task: { heat: 26, outside: 19, hill: 3 }, start: at(mixed(4)) },
  { task: { heat: 20, outside: 22, hill: 2 }, start: at(mixed(3)) },
]
