/**
 * Shortest paths on a circuit board seen from above, for the level 12 game. Lengths are in mm.
 * No React here. `npm test` compares it with a fast marching solver in `sim/safety-spacing`.
 *
 * Clearance is the shortest straight line through the air. Creepage is the shortest way along the
 * surface, so it has to walk round a slot, and it steps over one that is too narrow to count.
 */
export type Point = readonly [number, number]
/** A convex outline, corner after corner. */
export type Shape = Point[]
/** Left, top, width, height. */
export type Rect = readonly [number, number, number, number]
export type Slot = { x: number; y: number; width: number; length: number }

export const BOARD = { width: 34, height: 24 }
/**
 * What the example asks for. All of these are game values: real ones come from the standard, and
 * depend on voltage, pollution, material and altitude.
 */
export const NEED = { air: 5, surface: 8 }
/** Thinner air sparks over sooner, so the distance through air grows with altitude. Creepage does not. */
export const HIGHLAND_AIR = 6.5
/** A design has to beat the requirement by this much, for the tolerances of making the board. */
export const SPARE = 0.5
/** A slot narrower than this does not count: dirt and moisture bridge it. */
export const SLOT_COUNTS = 1
export const SLOT_SPARE = 0.2
/** The cutter must stay this far from any copper. */
export const CUTTER = 0.5

export const line = (points: Point[]) => points.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('')
export const outline = (shape: Shape) => `${line(shape)}Z`

export const box = ([x, y, w, h]: Rect): Shape => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]

/** A straight track of copper between two points. */
export function track([ax, ay]: Point, [bx, by]: Point, width = 1): Shape {
  const long = Math.hypot(bx - ax, by - ay) || 1
  const nx = ((by - ay) / long) * (width / 2)
  const ny = (-(bx - ax) / long) * (width / 2)
  return [[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]]
}

const ROUND = 10
/** Upright, with the round ends a milling cutter leaves. */
export function slotShape({ x, y, width, length }: Slot): Shape {
  const r = width / 2
  const straight = Math.max(0, length / 2 - r)
  const end = (from: number, cy: number): Point[] =>
    Array.from({ length: ROUND + 1 }, (_, i) => {
      const a = from + (i / ROUND) * Math.PI
      return [x + r * Math.cos(a), cy + r * Math.sin(a)]
    })
  return [...end(0, y + straight), ...end(Math.PI, y - straight)]
}

const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

function nearestOn(p: Point, a: Point, b: Point): Point {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
  return [a[0] + t * dx, a[1] + t * dy]
}

/** How much of the line from `a` to `b` lies inside a convex shape. */
function inside(a: Point, b: Point, shape: Shape) {
  let from = 0
  let to = 1
  let area = 0
  shape.forEach((p, i) => {
    const q = shape[(i + 1) % shape.length]
    area += p[0] * q[1] - q[0] * p[1]
  })
  const turn = Math.sign(area)
  for (let i = 0; i < shape.length; i++) {
    const p = shape[i]
    const q = shape[(i + 1) % shape.length]
    const side = (r: Point) => turn * ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]))
    const sa = side(a)
    const sb = side(b)
    if (sa <= 0 && sb <= 0) return 0
    if (sa < 0) from = Math.max(from, sa / (sa - sb))
    else if (sb < 0) to = Math.min(to, sa / (sa - sb))
  }
  return Math.max(0, to - from) * gap(a, b)
}
const blocked = (a: Point, b: Point, wall?: Shape) => wall !== undefined && inside(a, b, wall) > 1e-6

export type Path = {
  points: Point[]
  length: number
  /** Legs that cost nothing, by the index of the point they start from: across loose metal, or a tiny hop. */
  free?: number[]
}
const none: Path = { points: [], length: Infinity }
const shorter = (a: Path, b: Path) => (b.length < a.length ? b : a)

function toShape(p: Point, shape: Shape): Path {
  if (inside(p, [p[0] + 1e-6, p[1]], shape) > 0) return { points: [p, p], length: 0 }
  return shape.reduce<Path>((best, a, i) => {
    const near = nearestOn(p, a, shape[(i + 1) % shape.length])
    return shorter(best, { points: [p, near], length: gap(p, near) })
  }, none)
}

const flip = (p: Path): Path => ({ points: [...p.points].reverse(), length: p.length })

function straight(a: Shape, b: Shape): Path {
  for (let i = 0; i < a.length; i++) if (inside(a[i], a[(i + 1) % a.length], b) > 1e-9) return { points: [a[i], a[i]], length: 0 }
  const best = a.reduce((best, p) => shorter(best, toShape(p, b)), none)
  return b.reduce((best, p) => shorter(best, flip(toShape(p, a))), best)
}

/** Along the surface from one piece of copper to another, round the slot if it is in the way. */
function crawl(a: Shape, b: Shape, wall?: Shape): Path {
  const direct = straight(a, b)
  if (!wall || !blocked(direct.points[0], direct.points[1], wall)) return direct
  const on = wall.map(([, y]) => y > 0.01 && y < BOARD.height - 0.01)
  const open = (p: Path) => (blocked(p.points[0], p.points[1], wall) ? none : p)
  // A slot is one convex wall, so the way round it leaves `a`, follows the edge, and leaves for `b`.
  const first = wall.map((v, i) => (on[i] ? flip(open(toShape(v, a))) : none))
  const last = wall.map((v, i) => (on[i] ? open(toShape(v, b)) : none))
  let best = none
  for (let i = 0; i < wall.length; i++) {
    if (first[i].length === Infinity) continue
    for (const way of [1, -1]) {
      const points = [...first[i].points]
      let length = first[i].length
      for (let k = 0; k < wall.length; k++) {
        const at = (i + way * k + wall.length * k) % wall.length
        if (!on[at]) break
        if (k > 0) {
          length += gap(points[points.length - 1], wall[at])
          points.push(wall[at])
        }
        if (length >= best.length) break
        if (last[at].length < Infinity) best = shorter(best, { points: [...points, last[at].points[1]], length: length + last[at].length })
      }
    }
  }
  return best
}

export type Copper = {
  /** Connected to the mains. */
  hot: Shape[]
  /** Connected to the 48 V side, which people can touch. */
  safe: Shape[]
  /** Metal joined to neither, such as a screw. A path crosses it for nothing. */
  loose: Shape[]
  slot?: Slot
}

/** A chain of legs, with loose metal as stepping stones. Hops of less than 1 mm count as nothing. */
function chain(groups: Shape[][], leg: (a: Shape, b: Shape) => Path): Path {
  const link = (a: Shape[], b: Shape[]) => a.reduce((best, p) => b.reduce((sofar, q) => shorter(sofar, leg(p, q)), best), none)
  const last = groups.length - 1
  let best = link(groups[0], groups[last])
  for (let i = 1; i < last; i++) {
    const one = link(groups[0], groups[i])
    const two = link(groups[i], groups[last])
    const counts = (p: Path) => (p.length < SLOT_COUNTS - 1e-9 ? 0 : p.length)
    const across = one.points.length - 1
    best = shorter(best, {
      points: [...one.points, ...two.points],
      length: counts(one) + counts(two),
      free: [across, ...(counts(one) ? [] : one.points.slice(1).map((_, k) => k)), ...(counts(two) ? [] : two.points.slice(1).map((_, k) => across + 1 + k))],
    })
  }
  return best
}

const groupsOf = ({ hot, safe, loose }: Copper) => [hot, ...loose.map((m) => [m]), safe]

export const clearance = (c: Copper): Path => chain(groupsOf(c), straight)
export function creepage(c: Copper): Path {
  const wall = c.slot && c.slot.width >= SLOT_COUNTS - 1e-9 ? slotShape(c.slot) : undefined
  return chain(groupsOf(c), (a, b) => crawl(a, b, wall))
}

/** Bare board left between the slot and the nearest copper. */
export function cutterRoom({ hot, safe, loose, slot }: Copper) {
  if (!slot) return Infinity
  const cut = slotShape(slot)
  return Math.min(...[...hot, ...safe, ...loose].map((s) => straight(cut, s).length))
}

/** `slim` meets the requirement with nothing to spare: sent back, but not a lost round. */
export type Verdict = 'cut' | 'spark' | 'ant' | 'slim' | 'good'
export type Report = { air: Path; surface: Path; verdict: Verdict; slimIn?: 'air' | 'surface' | 'slot' }

export function inspect(copper: Copper, needAir = NEED.air): Report {
  const air = clearance(copper)
  const surface = creepage(copper)
  const under = (v: number, need: number) => v < need - 1e-6
  const verdict = (): Pick<Report, 'verdict' | 'slimIn'> => {
    if (cutterRoom(copper) < CUTTER - 1e-6) return { verdict: 'cut' }
    if (under(air.length, needAir)) return { verdict: 'spark' }
    if (under(surface.length, NEED.surface)) return { verdict: 'ant' }
    if (under(air.length, needAir + SPARE)) return { verdict: 'slim', slimIn: 'air' }
    if (under(surface.length, NEED.surface + SPARE)) return { verdict: 'slim', slimIn: 'surface' }
    // A slot this close to the limit fails as soon as the cutter wears.
    if (copper.slot && copper.slot.width < SLOT_COUNTS + SLOT_SPARE - 1e-6 && creepage({ ...copper, slot: undefined }).length < NEED.surface + SPARE) return { verdict: 'slim', slimIn: 'slot' }
    return { verdict: 'good' }
  }
  return { air, surface, ...verdict() }
}

/** The first `reach` mm of a path, as its corners. The last one is where the traveller stands. */
export function upTo({ points, free = [] }: Path, reach: number): Point[] {
  const out: Point[] = points.slice(0, 1)
  let left = reach
  for (let i = 0; i + 1 < points.length; i++) {
    const cost = free.includes(i) ? 0 : gap(points[i], points[i + 1])
    if (cost > left) {
      const t = left / cost
      out.push([points[i][0] + t * (points[i + 1][0] - points[i][0]), points[i][1] + t * (points[i + 1][1] - points[i][1])])
      return out
    }
    left -= cost
    out.push(points[i + 1])
  }
  return out
}
