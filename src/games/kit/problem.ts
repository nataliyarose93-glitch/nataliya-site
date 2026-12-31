/**
 * A calculation that has to be right before the player goes on. No React here, so that a test can try every
 * task, slip and guess of a level.
 */
import type { ReactNode } from 'react'

export type Given = { what: string; from?: string; value: string }

export type Judgement =
  /** `text` says what the picture now shows, with the sum. */
  | { kind: 'right'; text: string }
  /** Right method, rounded too far or in another unit. The player corrects it, and nothing is lost. */
  | { kind: 'near'; text: string }
  /** `ask` is the first number that is wrong. `title` names the slip and `text` says why it is one. */
  | { kind: 'wrong'; ask: string; title: string; text: string }

export type Ask<T> = {
  id: string
  label: string
  unit: string
  /** Each miss shows one more of these with the next task. The last is the same sum with other numbers. */
  help: ((task: T) => string)[]
}

export type Problem<T> = {
  question: string
  tasks: T[]
  given: (task: T) => Given[]
  asks: Ask<T>[]
  judge: (task: T, values: Record<string, number>) => Judgement
  formula: ReactNode
  /** The formula waits behind a button. Opening it is free. */
  recall?: boolean
  button: string
}

/** Within `share` of `target`. */
export const close = (value: number, target: number, share = 0.03) => Math.abs(value / target - 1) <= share

export type Slip = { value: number; title: string; text: string }
/** The usual mistake that leads to this number, if there is one. */
export const slipOf = (value: number, slips: Slip[]) => slips.find((s) => close(value, s.value))

/** Three digits, without zeros at the end. */
export const digits = (value: number) => String(Number(value.toPrecision(3)))
