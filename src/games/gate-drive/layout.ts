/** The scene of level 15, in plot pixels: the pipe with its two dragons, then two lanes of waveforms. */
export function layout(width: number, height: number) {
  const small = width < 560
  const w = small ? width : Math.round(width * 0.36)
  const h = small ? 112 : height
  const lanes = small ? { left: 8, right: width - 8, top: h + 8, bottom: height - 6 } : { left: w + 16, right: width - 16, top: 40, bottom: height - 12 }
  const split = lanes.top + (lanes.bottom - lanes.top) * 0.58
  const spot = (share: number) => (small ? { x: 26 + (width - 52) * share, y: 76 } : { x: w * 0.42, y: 56 + (h - 84) * share })
  return {
    width, height, small, w, h,
    /** Along the pipe, from the bus to zero. */
    bus: spot(0), upper: spot(0.25), mid: spot(0.5), lower: spot(0.75), zero: spot(1),
    size: small ? 0.72 : 1.2,
    gates: { left: lanes.left, right: lanes.right, top: lanes.top, bottom: split - 5 },
    volts: { left: lanes.left, right: lanes.right, top: split + 5, bottom: lanes.bottom },
  }
}
export type Layout = ReturnType<typeof layout>
export type Lane = Layout['gates']

const BEFORE = 20e-9
const AFTER = 120e-9
/** Only the two handovers are drawn, at one scale. The 0.4 us in between, when nothing moves, is cut out. */
export function clock(at: [number, number, number, number], longest: number, left: number, right: number) {
  const span = BEFORE + longest + AFTER
  const middle = 14
  const half = (right - left - middle) / 2
  const starts = [at[0] - BEFORE, at[2] - BEFORE]
  return {
    span, starts, half,
    offsets: [left, left + half + middle],
    x: (t: number) => {
      const i = t >= starts[1] ? 1 : 0
      return left + i * (half + middle) + (Math.min(span, t - starts[i]) / span) * half
    },
    /** Time of the simulation after `p` of the show, 0 to 1. */
    time: (p: number) => (p < 0.5 ? starts[0] + p * 2 * span : starts[1] + (p - 0.5) * 2 * span),
  }
}
export type Clock = ReturnType<typeof clock>
