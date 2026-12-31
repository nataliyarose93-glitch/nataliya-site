/**
 * How one period is laid out on the screen, from 0 to 1. The moments in which a leg is open last a fraction of a
 * microsecond out of 10, so they are drawn wider and played slower than the rest, and the screen says so.
 */
import { HALF, type Cycle } from './physics.ts'

/** `left` and `right`: that leg is open. `a` and `b`: a push. `round`: the current circles and nobody pushes. */
export type Phase = 'left' | 'a' | 'right' | 'round' | 'b'
/** `second` marks the mirrored half of the period. Times in seconds, places from 0 to 1. */
export type Part = { phase: Phase; second: boolean; from: number; to: number; start: number; end: number }

/** Seconds of play for one period. */
export const SECONDS = 11

/** `wide` gives the open legs most of the width, and more to a longer gap. */
export function partsOf({ setting: { shift, dead } }: Cycle, wide: boolean): Part[] {
  const open = wide ? 0.05 + 0.29e6 * dead : 0.035
  const rest = (0.5 - 2 * open) / (HALF - 2 * dead)
  const off = shift * HALF
  const half: [Phase, number, number][] = [['left', 0, dead], ['a', dead, off], ['right', off, off + dead], ['round', off + dead, HALF]]
  const parts: Part[] = []
  let at = 0
  for (const second of [false, true])
    for (const [phase, start, end] of half) {
      const from = at
      at += phase === 'left' || phase === 'right' ? open : rest * (end - start)
      const later = second ? HALF : 0
      parts.push({ phase: phase === 'a' && second ? 'b' : phase, second, from, to: at, start: start + later, end: end + later })
    }
  parts[parts.length - 1].to = 1
  return parts
}
export const isOpen = (p: Phase) => p === 'left' || p === 'right'
export const partAt = (parts: Part[], u: number) => parts.find((p) => u < p.to) ?? parts[parts.length - 1]
/** The moment of the circuit that is drawn at `u`, within `part`. */
export const timeAt = (u: number, p: Part) => p.start + ((u - p.from) / (p.to - p.from)) * (p.end - p.start)
/** Where a moment of the circuit is drawn. */
export const placeOf = (t: number, p: Part) => p.from + ((t - p.start) / (p.end - p.start)) * (p.to - p.from)
