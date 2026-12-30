import { FULL_AMPS } from './physics'

/** The scene of level 7, in plot pixels: water between two banks, and a strip for the waveform below. */
export type Layout = ReturnType<typeof layout>

export function layout(width: number, height: number) {
  const small = width < 560
  const scene = Math.round(height * 0.62)
  const ground = scene - 22
  const bank = Math.min(190, width * 0.26)
  return {
    width, height, small, scene, ground, bank,
    fish: { x: width / 2, y: ground - (small ? 18 : 24), rest: small ? 27 : 42, full: small ? 54 : 86 },
    right: width - bank / 2,
    strip: { top: scene + 8, bottom: height - 8 },
  }
}

/** The core holds energy in step with its area, so twice the current looks four times as full. */
export const girth = (L: Layout, amps: number) =>
  Math.sqrt(L.fish.rest ** 2 + (L.fish.full ** 2 - L.fish.rest ** 2) * Math.min(1.25, amps / FULL_AMPS) ** 2)
