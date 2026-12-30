import { CORE } from './physics'

/** The scene in plot pixels: a core seen in section, and the field in its window drawn below. */
export type Layout = ReturnType<typeof layout>

export function layout(width: number, height: number) {
  const small = width < 560
  const leg = small ? 26 : 64
  const room = Math.min(width - 2 * leg - 20, 820)
  const left = (width - room) / 2
  const top = 34
  const inside = top + (small ? 48 : 58)
  const end = Math.round(height * (small ? 0.64 : 0.66))
  return {
    width, height, small, leg, top, left,
    right: left + room,
    /** The window between the two halves of the core. */
    inside, end,
    foot: end + 14,
    /** Bare length at both ends of every layer. */
    bare: small ? 11 : 15,
    /** Pixels per metre across the window. */
    scale: room / CORE.window.depth,
    base: height - 10,
    peak: end + 14 + (small ? 28 : 30),
  }
}
