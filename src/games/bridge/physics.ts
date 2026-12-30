/**
 * Physics of the level 8 game: a full bridge on the 400 V bus, a transformer, a rectifier and a filter.
 * No React here. `npm test` compares it with the ngspice runs in `sim/bridge/reference.json`.
 *
 * SI units. All values are generic.
 */
export const BUS = 400
/** Rectifier and winding drop at full load, 62.5 A. */
export const DROP = 1

/**
 * Output of the bridge. It pushes twice per period, once each way, and each push loses one dead time.
 * `ratio` is primary turns over secondary turns.
 */
export const outputVolts = (ratio: number, dead: number, frequency: number) =>
  Math.max(0, (BUS / ratio) * (1 - 2 * dead * frequency) - DROP)

/**
 * `dead` runs from telling one switch to open until telling the other to close. `closing` is how long the
 * first one still conducts after it was told, less the delay of the second.
 */
export const conductsTogether = (dead: number, closing: number) => dead < closing
