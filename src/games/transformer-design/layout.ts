import { CORE } from './physics'

/** Below this height in pixels everything has to be flatter. */
const LOW = 200

/** The scene in plot pixels: a core seen in section, and the field in its window drawn below. */
export type Layout = ReturnType<typeof layout>

/** `low` is the flat drawing of a phone, where the hill is left out until it is the subject. */
export function layout(width: number, height: number, withHill: boolean) {
  const low = height < LOW
  const hill = withHill || !low
  const small = width < 420
  const leg = small ? 26 : 40
  const room = width - 2 * leg - 6
  const left = (width - room) / 2
  const top = 3
  const inside = top + (low ? 23 : small ? 44 : 50)
  const end = low ? inside + (hill ? 44 : height - inside - 12) : Math.round(height * (small ? 0.5 : 0.58))
  const foot = end + (low ? 9 : 14)
  return {
    width, height, small, low, hill, leg, top, left,
    right: left + room,
    /** The window between the two halves of the core. */
    inside, end, foot,
    /** Where the numbers stand on the core. */
    read: top + (low ? 16 : 27),
    /** Bare length at both ends of every layer. */
    bare: low ? 6 : small ? 11 : 15,
    /** Pixels per metre across the window. */
    scale: room / CORE.window.depth,
    base: height - (low ? 2 : 6),
    peak: foot + (low ? 10 : 34),
  }
}

export const hillNote = (hidden?: boolean) => (hidden ? '山有几层高？送检才看得到' : '挤在绕组里的磁场：山越高，铜越烫')
