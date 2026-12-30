/** The scene of level 8, in plot pixels: two locks between a high and a low basin, and a strip for the timing. */
export function layout(width: number, height: number) {
  const small = width < 560
  const w = small ? width : Math.round(width * 0.56)
  const h = small ? Math.round(height * 0.63) : height
  const top = { from: small ? 30 : 40, to: small ? 54 : 78 }
  const bottom = { from: h - (small ? 22 : 38), to: h }
  const mid = (top.to + bottom.from) / 2
  const shaft = small ? 38 : 50
  return {
    width, height, small, w, h, top, bottom, mid, shaft,
    left: w * 0.235,
    right: w * 0.625,
    wheel: { x: w * 0.43, r: small ? 21 : 32 },
    load: { x: w * 0.88, size: Math.min(small ? 74 : 118, w * 0.27) },
    gate: { upper: top.to + 9, lower: bottom.from - 9, thick: small ? 12 : 15 },
    strip: small
      ? { left: 10, right: width - 10, top: h + 10, bottom: height - 6 }
      : { left: w + 20, right: width - 20, top: 30, bottom: height - 22 },
  }
}
export type Layout = ReturnType<typeof layout>

/** 'a' is upper left with lower right, 'b' the other diagonal. */
export type Pair = 'a' | 'b'
