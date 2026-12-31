import type { Place } from './board'

/** Half circles down from `from` to `to`, bulging to one side. */
export const winding = ([[x, from], [, to]]: [Place, Place], turns: number, side: 1 | -1) => {
  const n = Math.max(1, Math.round(turns))
  const r = (to - from) / n / 2
  return `M${x} ${from}${`a${Math.min(11, Math.max(r, 7))} ${r} 0 0 ${side > 0 ? 1 : 0} 0 ${2 * r}`.repeat(n)}`
}
