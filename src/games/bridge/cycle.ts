import type { Pair } from './layout'

/** The bridge in slow motion, for the rounds where it runs by itself. */
export const CYCLE = 1.9

/** `wait` is the share of each push that both diagonals stay shut. */
export function cycleAt(time: number, wait: number): { a: number; b: number; push?: Pair; level: number; swing: number } {
  const p = (time / CYCLE) % 1
  const second = p >= 0.5
  const q = (p % 0.5) * 2
  const shutFrom = 1 - wait
  const closing = 0.14
  const open = q < shutFrom - closing ? 1 : Math.max(0, (shutFrom - q) / closing)
  const pushing = q < shutFrom
  const me: Pair = second ? 'b' : 'a'
  const waited = pushing ? 0 : (q - shutFrom) / wait
  const near = me === 'a' ? 1 : 0
  return {
    a: me === 'a' ? open : 0,
    b: me === 'b' ? open : 0,
    push: pushing ? me : undefined,
    level: near + (1 - 2 * near) * waited,
    swing: (me === 'a' ? 1 : -1) * (Math.min(1, q / shutFrom) - 0.5) * 150,
  }
}
