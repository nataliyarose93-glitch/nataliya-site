import { BOARD, box, HIGHLAND_AIR, inspect, NEED, track, type Copper, type Point, type Rect, type Shape } from './physics.ts'

/** The boards of level 12, in mm. No React, so that the tests can search them for solutions. */
export type Side = 'hot' | 'safe' | 'loose'
export type Art = 'plug' | 'probe' | 'screw' | 'chip' | 'coil' | 'opto' | 'plain'

export type Piece = {
  id: string
  name: string
  side: Side
  art: Art
  /** Middle of the part. */
  at: Point
  /** Drawn body around the middle: nothing else may overlap it. */
  body: readonly [number, number]
  /** Copper around the middle. */
  pads: Rect[]
  /** Where the middle may go. Fixed when missing. */
  roam?: Rect
  /** Joined to this point by a straight track that follows the part. */
  wire?: Point
}
export type Fixed = { side: 'hot' | 'safe'; rect: Rect; label?: string }
export type Task = {
  fixed: Fixed[]
  pieces: Piece[]
  /** Length and start of the slot. The player sets its width where there is one. */
  slot?: { length: number; at: Point; width: number }
  needAir: number
}
export type Setup = { at: Record<string, Point>; slot?: { at: Point; width: number } }

const plug = (at: Point, roam: Rect): Piece => ({ id: 'plug', name: '48 V 插座', side: 'safe', art: 'plug', at, roam, body: [6, 7], pads: [[-2, -2.7, 4, 2], [-2, 0.7, 4, 2]] })
const probe = (at: Point, roam: Rect, wire: Point): Piece => ({ id: 'probe', name: '温度探头', side: 'safe', art: 'probe', at, roam, wire, body: [4.4, 4.4], pads: [[-1.2, -1.2, 2.4, 2.4]] })
const screw = (at: Point, roam: Rect): Piece => ({ id: 'screw', name: '螺丝', side: 'loose', art: 'screw', at, roam, body: [4.4, 4.4], pads: [[-1.5, -1.5, 3, 3]] })
const chip = (at: Point, roam: Rect): Piece => ({ id: 'chip', name: '输出芯片', side: 'safe', art: 'chip', at, roam, body: [5, 8], pads: [[-2.5, -3.2, 1.6, 1.6], [-2.5, -0.8, 1.6, 1.6], [-2.5, 1.6, 1.6, 1.6]] })
/** Its pins are as far apart as they are: the part itself cannot be stretched. */
const opto = (at: Point): Piece[] => [
  { id: 'opto-in', name: '', side: 'hot', art: 'plain', at, body: [0, 0], pads: [[-4.6, -2.1, 1.6, 1.6], [-4.6, 0.5, 1.6, 1.6]] },
  { id: 'opto-out', name: '光耦', side: 'safe', art: 'opto', at, body: [6.4, 5.4], pads: [[3, -2.1, 1.6, 1.6], [3, 0.5, 1.6, 1.6]] },
]

export const APART: Task[] = [
  {
    needAir: NEED.air,
    fixed: [
      { side: 'hot', rect: [0.8, 0.8, 8.2, 22.4], label: '220 V' },
      { side: 'hot', rect: [9, 0.8, 15, 4] },
    ],
    pieces: [plug([14, 14], [12.4, 8.4, 18, 11.6])],
  },
  {
    needAir: NEED.air,
    fixed: [
      { side: 'hot', rect: [0.8, 0.8, 8.2, 22.4], label: '220 V' },
      { side: 'hot', rect: [9, 7.6, 9, 4.4] },
      { side: 'safe', rect: [28, 0.8, 5.2, 5.2], label: '48 V' },
    ],
    pieces: [probe([16.5, 19.5], [15, 14.6, 16.4, 6.6], [29.4, 5])],
  },
  {
    needAir: NEED.air,
    fixed: [
      { side: 'hot', rect: [0.8, 0.8, 8.2, 22.4], label: '220 V' },
      { side: 'hot', rect: [9, 14.6, 5, 8.6] },
      { side: 'safe', rect: [25.4, 13.4, 7.8, 9.8], label: '48 V' },
    ],
    pieces: [screw([17, 9], [12, 3, 13, 18]), plug([22.5, 6], [16, 4.4, 14.4, 5])],
  },
]

export const SLOTTED: Task[] = [
  {
    needAir: NEED.air,
    fixed: [
      { side: 'hot', rect: [0.8, 0.8, 7.2, 22.4], label: '220 V' },
      { side: 'safe', rect: [26, 0.8, 7.2, 22.4], label: '48 V' },
      { side: 'hot', rect: [8, 11, 5, 2] },
      { side: 'safe', rect: [21, 11, 5, 2] },
    ],
    pieces: opto([17, 12]),
    slot: { length: 12, at: [17, 6.5], width: 0.6 },
  },
  {
    needAir: NEED.air,
    fixed: [
      { side: 'hot', rect: [0.8, 0.8, 10.2, 22.4], label: '220 V' },
      { side: 'safe', rect: [28.2, 0.8, 5, 22.4], label: '48 V' },
      { side: 'hot', rect: [11, 8, 4.2, 8] },
    ],
    pieces: [chip([22, 12], [20, 7, 5.6, 10])],
    slot: { length: 14, at: [17.5, 12], width: 1.6 },
  },
]

export const HIGHLAND: Task[] = [
  {
    needAir: HIGHLAND_AIR,
    fixed: [
      { side: 'hot', rect: [0.8, 0.8, 9.2, 22.4], label: '220 V' },
      { side: 'safe', rect: [28.6, 0.8, 4.6, 22.4], label: '48 V' },
      { side: 'hot', rect: [10, 2.6, 4.7, 13] },
      { side: 'safe', rect: [23.6, 18.4, 5, 4.8] },
    ],
    pieces: [chip([21.5, 8], [20, 5, 5.5, 11]), screw([19, 18.5], [13, 12, 12.6, 9.4])],
    slot: { length: 14, at: [17, 8], width: 0.8 },
  },
]

export const startOf = (task: Task): Setup => ({
  at: Object.fromEntries(task.pieces.map((p) => [p.id, p.at])),
  slot: task.slot && { at: task.slot.at, width: task.slot.width },
})

export const moved = ([x, y, w, h]: Rect, [dx, dy]: Point): Rect => [x + dx, y + dy, w, h]

export function copperOf(task: Task, setup: Setup): Copper {
  const copper: Copper = { hot: [], safe: [], loose: [] }
  for (const f of task.fixed) copper[f.side].push(box(f.rect))
  for (const p of task.pieces) {
    const at = setup.at[p.id]
    const shapes: Shape[] = p.pads.map((r) => box(moved(r, at)))
    if (p.wire) shapes.push(track(p.wire, at))
    copper[p.side].push(...shapes)
  }
  if (task.slot && setup.slot) copper.slot = { x: setup.slot.at[0], y: setup.slot.at[1], width: setup.slot.width, length: task.slot.length }
  return copper
}

export const check = (task: Task, setup: Setup) => inspect(copperOf(task, setup), task.needAir)

const overlap = (a: Rect, b: Rect) => a[0] < b[0] + b[2] - 1e-9 && b[0] < a[0] + a[2] - 1e-9 && a[1] < b[1] + b[3] - 1e-9 && b[1] < a[1] + a[3] - 1e-9
const bodyOf = (p: Piece, [x, y]: Point): Rect => [x - p.body[0] / 2, y - p.body[1] / 2, p.body[0], p.body[1]]

/** Parts stay inside their area and never sit on other copper or on each other. */
export function fits(task: Task, setup: Setup, id: string, to: Point) {
  if (id === 'slot') {
    const half = task.slot!.length / 2
    return to[0] >= 2 && to[0] <= BOARD.width - 2 && to[1] >= half && to[1] <= BOARD.height - half
  }
  const piece = task.pieces.find((p) => p.id === id)!
  const [x, y, w, h] = piece.roam!
  if (to[0] < x - 1e-9 || to[0] > x + w + 1e-9 || to[1] < y - 1e-9 || to[1] > y + h + 1e-9) return false
  const body = bodyOf(piece, to)
  if (task.fixed.some((f) => overlap(body, f.rect))) return false
  return task.pieces.every((p) => p.id === id || !p.body[0] || !overlap(body, bodyOf(p, setup.at[p.id])))
}
