import type { ReactNode } from 'react'

/** `on` and `off` are the two states of a switch, `heat` is what it costs, `guide` is for comparison. */
export type Tone = 'on' | 'off' | 'heat' | 'guide'
export type Point = [number, number]

export type Lane = {
  id: string
  /** Same number as on the part of the drawing that causes this waveform. */
  no?: number
  title: ReactNode
  /** Cause and effect in numbers, such as 接通 2.8 µs → 升 1.6 A. */
  note?: ReactNode
  /** Share of the height. */
  share: number
  y: [number, number]
  bands?: { from: number; to: number }[]
  /** Each trace is a set of separate lines. `fill` closes them down to that value. */
  traces: { tone: Tone; lines: Point[][]; fill?: number; dashed?: boolean }[]
  /** Extra SVG in pixels. */
  draw?: (px: (t: number) => number, py: (v: number) => number) => ReactNode
}

export const SIDE = 12
export const FLAG = 24
export const HEAD = 21
export const FOOT = 20

/** Where each lane begins and ends. A drawing beside a `Scope` uses it to line up with one. `foot` is the room for the line below. */
export function layout(lanes: Lane[], height: number, foot = FOOT) {
  const room = height - FLAG - foot - HEAD * lanes.length
  const total = lanes.reduce((sum, l) => sum + l.share, 0)
  let top = FLAG
  return lanes.map((lane) => {
    const from = top + HEAD
    const to = from + (room * lane.share) / total
    top = to
    return { lane, from, to }
  })
}
export const scale = ({ lane, from, to }: ReturnType<typeof layout>[number]) => (v: number) =>
  to - 4 - ((v - lane.y[0]) / (lane.y[1] - lane.y[0])) * (to - from - 8)
