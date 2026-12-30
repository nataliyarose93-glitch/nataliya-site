import { DEVICES, deadTime, heat, leftAfter, PUSH, type Heat, type Kind } from './physics.ts'

/** What each step asks for, and how a choice is judged. No React. Prices are made up for the game. */

export type Control = 'kind' | 'milliohms' | 'kHz'
export type Design = { kind: Kind; milliohms: number; kHz: number }
export type Task = {
  start: Design
  controls: Control[]
  bus: number
  /** Most heat of all four, in W, and most coins for one. */
  heat: number
  coins: number
  /** Largest transformer, compared with 100 kHz. */
  size?: number
}
export type Loss = 'volts' | 'hard' | 'hot'
export type Slim = 'coins' | 'big' | 'tight'
export type Verdict = { loss?: Loss; slim?: Slim }

export const KINDS: { kind: Kind; name: string }[] = [
  { kind: 'si', name: '硅' },
  { kind: 'sic', name: '碳化硅' },
  { kind: 'gan', name: '氮化镓' },
  { kind: 'sic1200', name: '碳化硅' },
]
const PRICE: Record<Kind, [base: number, per: number]> = { si: [2, 520], sic: [5, 900], gan: [5, 750], sic1200: [6, 1500] }
export const coins = ({ kind, milliohms }: Design) => Math.round(PRICE[kind][0] + PRICE[kind][1] / milliohms)
export const sizeAt = (kHz: number) => (100 / kHz) ** 0.7

/** Highest voltage in the grid's worst case, against 80 % of the rating as in level 7. */
export const topVolts = (bus: number) => bus * 1.1
export const SHARE = 0.8
/** A switch may close on this much. The game wants to see it reached with a tenth of the dead time to spare. */
export const EMPTY = 20
const SPARE = 0.9

export const measure = (d: Design, task: Task): Heat => heat(d.kind, d.milliohms / 1e3, d.kHz * 1e3, task.bus)

export function judge(d: Design, task: Task, h = measure(d, task)): Verdict {
  if (topVolts(task.bus) > SHARE * DEVICES[d.kind].rated) return { loss: 'volts' }
  if (h.left > EMPTY) return { loss: 'hard' }
  if (h.total > task.heat) return { loss: 'hot' }
  if (leftAfter(d.kind, d.milliohms / 1e3, task.bus, (PUSH * 400) / task.bus, SPARE * deadTime(d.kHz * 1e3)) > EMPTY) return { slim: 'tight' }
  if (coins(d) > task.coins) return { slim: 'coins' }
  if (task.size && sizeAt(d.kHz) > task.size) return { slim: 'big' }
  return {}
}

const si = (milliohms: number, kHz: number): Design => ({ kind: 'si', milliohms, kHz })
export const CUT: Task[] = [
  { start: si(120, 60), controls: ['milliohms'], bus: 400, heat: 25, coins: 16 },
  { start: si(50, 100), controls: ['milliohms'], bus: 400, heat: 20, coins: 40 },
]
export const FASTER: Task[] = [
  { start: si(42, 300), controls: ['milliohms'], bus: 400, heat: 32, coins: 40 },
  { start: si(45, 100), controls: ['milliohms', 'kHz'], bus: 400, heat: 28, coins: 40, size: 0.65 },
]
export const MATERIAL: Task[] = [
  { start: si(80, 500), controls: ['kind', 'milliohms'], bus: 400, heat: 26, coins: 22 },
  { start: { kind: 'gan', milliohms: 50, kHz: 100 }, controls: ['kind', 'milliohms'], bus: 400, heat: 30, coins: 11 },
  { start: { kind: 'gan', milliohms: 50, kHz: 150 }, controls: ['kind', 'milliohms'], bus: 800, heat: 8, coins: 28 },
]
export const RANGE = { milliohms: { min: 15, max: 150, step: 1 }, kHz: { min: 60, max: 400, step: 10 } }
