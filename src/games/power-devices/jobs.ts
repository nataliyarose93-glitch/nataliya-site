import { DEVICES, type Kind, type Setting } from './physics.ts'

/** The stage of the first two rounds: one half of a 3 kW supply, at the highest voltage and current it is drawn for. */
export const KNOWN: Setting = { kind: 'si650', ohm: 0.12, bus: 400, from: 200, watts: 1500, f: 100e3 }
export const HIGHEST_BUS = 440
/** Where the slider starts in the first two rounds. */
export const START = 0.3
export const [LEAST, MOST] = [0.03, 0.4]

/** The same chip size, made for another voltage. */
export const RATINGS: Kind[] = ['si600', 'si650', 'si800']
export const atRating = (kind: Kind): Setting => ({
  ...KNOWN, kind, bus: HIGHEST_BUS, ohm: (KNOWN.ohm * DEVICES[kind].ohm) / DEVICES.si650.ohm,
})

export const KINDS: Kind[] = ['si650', 'sic650', 'gan650', 'sic1200']
type Job = Omit<Setting, 'kind' | 'ohm'>
const { bus, from, watts, f } = KNOWN
/** Another try gets the other numbers. */
export const NEW_JOBS: Job[][] = [
  [{ bus, from, watts, f: 200e3 }, { bus, from, watts, f: 180e3 }],
  [{ bus: 880, from: 540, watts: 3000, f }, { bus: 830, from: 540, watts: 3000, f }],
]
