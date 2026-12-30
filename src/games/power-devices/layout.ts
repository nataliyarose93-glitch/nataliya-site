/** The scene of level 14, in plot pixels: the chip on its heat sink, the voltage it has to lose, and the heat. */
export function layout(width: number, height: number) {
  const small = width < 560
  const w = Math.round(width * (small ? 0.4 : 0.38))
  const left = w + (small ? 4 : 20)
  const right = width - (small ? 8 : 20)
  const foot = height - (small ? 76 : 92)
  return {
    width, height, small, w,
    x: w / 2,
    /** Top of the heat sink, and the side of the largest chip. */
    foot,
    side: small ? 112 : 190,
    plot: { left, right, top: small ? 48 : 44, bottom: height - (small ? 120 : 126) },
    bar: { left, right, top: height - (small ? 66 : 72), height: small ? 22 : 26 },
  }
}
export type Layout = ReturnType<typeof layout>
