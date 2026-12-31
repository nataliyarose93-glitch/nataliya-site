import { CORE } from './physics'

/** The scene in plot pixels: a core seen in section, and the field in its window drawn below. */
export type Layout = ReturnType<typeof layout>

export function layout(width: number, height: number) {
  const small = width < 420
  const leg = small ? 26 : 40
  const room = width - 2 * leg - 6
  const left = (width - room) / 2
  const top = 3
  const inside = top + (small ? 44 : 50)
  const end = Math.round(height * (small ? 0.5 : 0.58))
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
    base: height - 6,
    peak: end + 14 + 34,
  }
}
