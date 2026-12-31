/**
 * How one period is laid out on the screen, from 0 to 1. The gaps last 250 ns out of about 9 µs, so they are
 * drawn wider and played slower than the pushes, and the screen says so.
 */
import type { Cycle } from './cycle.ts'

const PUSH = 0.3
const GAP = 0.2
/** Seconds of play for one period. */
export const SECONDS = 9
/** For so long after a hard turn-on the drawing shows it. */
export const BANG = 0.09

export type Phase = 'a' | 'gapA' | 'b' | 'gapB'
export type Part = { phase: Phase; from: number; to: number }
export const PARTS: Part[] = [
  { phase: 'a', from: 0, to: PUSH },
  { phase: 'gapA', from: PUSH, to: PUSH + GAP },
  { phase: 'b', from: PUSH + GAP, to: 2 * PUSH + GAP },
  { phase: 'gapB', from: 2 * PUSH + GAP, to: 1 },
]
export const isGap = (p: Phase) => p === 'gapA' || p === 'gapB'
export const partAt = (u: number) => PARTS.find((p) => u < p.to) ?? PARTS[3]

/** The moment of the circuit that is drawn at `u`, within `part`. */
export function timeAt(u: number, part: Part, { on, gap }: Pick<Cycle, 'on' | 'gap'>) {
  const half = on + gap
  const k = (u - part.from) / (part.to - part.from)
  const start = part.phase === 'a' ? 0 : part.phase === 'gapA' ? on : part.phase === 'b' ? half : half + on
  return start + k * (isGap(part.phase) ? gap : on)
}
