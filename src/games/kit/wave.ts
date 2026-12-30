/** An on-off wave as plot points. `phase` is in periods and scrolls it to the left. */
export function squareWave(duty: number, phase: number, periods: number, high: number): [number, number][] {
  if (duty <= 0) return [[0, 0], [periods, 0]]
  if (duty >= 1) return [[0, high], [periods, high]]
  const p = phase - Math.floor(phase)
  const out: [number, number][] = [[0, p < duty ? high : 0]]
  for (let k = 0; k <= periods + 1; k++) {
    for (const [x, from, to] of [[k - p, 0, high], [k - p + duty, high, 0]]) {
      if (x > 0 && x < periods) out.push([x, from], [x, to])
    }
  }
  out.push([periods, out[out.length - 1][1]])
  return out
}
