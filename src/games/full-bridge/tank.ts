import type { Place } from './board'

/** Extra length the bridge needs for a tank, for `board` and `FullBridge`. */
export const TANK_ROOM = 54

/**
 * A coil and a capacitor in series, in place of `link`, the stretch of wire from the left leg to the transformer.
 * `sim/full-bridge/board.test.ts` checks them together with the bridge. Current from the left leg enters at the first pin.
 */
export function tankIn([from, to]: [Place, Place]) {
  const y = from[1]
  const pins: Record<'tankCoil' | 'tankCapacitor', [Place, Place]> = {
    tankCoil: [[from[0] + 6, y], [from[0] + 42, y]],
    tankCapacitor: [[to[0] - 20, y], [to[0] - 10, y]],
  }
  const wires: Place[][] = [
    [from, pins.tankCoil[0]],
    [pins.tankCoil[1], pins.tankCapacitor[0]],
    [pins.tankCapacitor[1], to],
  ]
  return { pins, wires }
}
