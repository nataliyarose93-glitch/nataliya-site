/**
 * The LLC transformer of the example, 400 V to 48 V at 3 kW, on a core about the size of an ETD49.
 * One dimension only: layers lie side by side between the centre leg and the outer leg, and the
 * magnetic field runs along them. `sim/transformer-design` compares this with ngspice and with a
 * field solver in two dimensions, and `sim/README.md` lists what is left out.
 */

import { currentFor, fluxSwing, inductance, lossDensity, MU0, resistivity, saturation, STRAND, type Core } from '../magnetics/physics.ts'

/** 'p' is a layer of the primary, eight turns of litz. 's' is one turn of secondary foil. */
export type Layer = 'p' | 's'

export const RATIO = 8
export const FREQ = 100e3
const HOT = 100
const SIGMA = 1 / resistivity(HOT)
const OMEGA = 2 * Math.PI * FREQ
const SKIN = Math.sqrt(2 / (OMEGA * MU0 * SIGMA))
const OUT = { volts: 48, amps: 62.5 }
/** Drop of the rectifier, so the winding sees a little more than the output. */
const WINDING_VOLTS = OUT.volts + 1

/**
 * `window.depth` is the room for the layers, from the centre leg to the outer leg, after the former and some slack. `window.height` is
 * copper only: the bare margins at both ends keep primary and secondary apart along the surface.
 */
export const CORE: Core = {
  area: 211e-6,
  path: 114e-3,
  volume: 24.1e-6,
  window: { depth: 8.5e-3, height: 24.7e-3 },
  turnLength: 85e-3,
}
/** What the example's requirement asks for between primary and secondary, in mm. Real designs also need creepage, clearance and rules for thin layers and high frequency. */
export const REQUIRED_MM = 0.4
/** Tape gets thinner under the pressure of the winding, so a design has to start above the requirement. A game value. */
export const DESIGN_MM = 0.5
/** A thin film between two layers of the same winding. */
const FILM = 0.1e-3
export const FOIL = 0.3e-3
const FILL = 0.4
/** Room the design leaves for insulation. More turns share what remains. */
const SPARE = 2.5e-3
const DEPTH = CORE.window.depth
const WIDTH = CORE.window.height
const TURN = CORE.turnLength

/** Thickness of one primary layer when there are `turns` of them. */
export const litz = (turns: number) => (DEPTH - SPARE) / turns - FOIL

/** Peak flux density: volts and time over turns and area. The air gap has no part in it. */
export const peakFlux = (turns: number) => fluxSwing(CORE, turns, WINDING_VOLTS, 0.5 / FREQ) / 2
export const saturates = (turns: number) => peakFlux(turns) > saturation(HOT)
export const coreLoss = (turns: number) => lossDensity(FREQ, peakFlux(turns)) * CORE.volume

/** Magnetising inductance on the primary side, H. The gap is in mm. */
export const magnetizing = (turns: number, gapMm: number) => inductance(CORE, RATIO * turns, gapMm / 1000)
/** The gap in mm that gives this inductance. */
export function gapFor(turns: number, henry: number) {
  let lo = 0
  let hi = 20
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (magnetizing(turns, mid) > henry) lo = mid
    else hi = mid
  }
  return hi
}

const SECONDARY_AMPS = (Math.PI / (2 * Math.SQRT2)) * OUT.amps
/** The magnetising current is a triangle, a quarter period away from the load current. */
export const magnetizingAmps = (henry: number) => (RATIO * WINDING_VOLTS) / (4 * henry * FREQ) / Math.sqrt(3)
export const primaryAmps = (henry: number) => Math.hypot(SECONDARY_AMPS / RATIO, magnetizingAmps(henry))

/* —— One switching period —— */

/** What the tank needs in all, H: the coil outside and the leakage of the transformer. */
export const TANK_HENRY = 25e-6
const PEAK_AMPS = (Math.PI / 2) * OUT.amps
export const LOAD_AMPS = OUT.amps
const SENT_AMPS = PEAK_AMPS / RATIO

export type Moment = {
  /** Which way the bridge pushes. */
  push: 'a' | 'b'
  /** Across the secondary winding. */
  volts: number
  /** Flux density in the core, T. */
  flux: number
  /** Primary current that stays on the primary side, A. */
  stays: number
  /** Primary current that the secondary answers, A. The hill in the window follows this one. */
  sent: number
}

/**
 * The transformer at `share` of a period, from 0 to 1, with the bridge at the resonance of the tank and the
 * dead time left out. A constant voltage drives the flux in a straight line, and the core says what current
 * that takes. The tank makes the whole primary current one sine wave, a little late against the voltage, and what
 * does not stay behind goes to the secondary.
 */
export function momentAt(turns: number, gapMm: number, share: number): Moment {
  const u = ((share % 1) + 1) % 1
  const push = u < 0.5 ? 'a' : 'b'
  const peak = peakFlux(turns)
  // Left in the primary at the end of a push if the core stays far from full.
  const straight = (RATIO * WINDING_VOLTS) / (4 * FREQ * magnetizing(turns, gapMm))
  const flux = peak * (push === 'a' ? 4 * u - 1 : 3 - 4 * u)
  return {
    push,
    volts: push === 'a' ? WINDING_VOLTS : -WINDING_VOLTS,
    flux,
    stays: currentFor(CORE, RATIO * turns, gapMm / 1000, flux, HOT),
    sent: SENT_AMPS * Math.sin(2 * Math.PI * u) - straight * (Math.cos(2 * Math.PI * u) + flux / peak),
  }
}
/** Largest current that goes on to the secondary during a period, A at the primary. */
export const mostSent = (turns: number, gapMm: number) =>
  Math.max(...Array.from({ length: 41 }, (_, i) => momentAt(turns, gapMm, 0.15 + i / 200).sent))
/** What is left in the primary when the switches open. */
export const leftOver = (turns: number, gapMm: number) => currentFor(CORE, RATIO * turns, gapMm / 1000, peakFlux(turns), HOT)

export type Slice = {
  layer: Layer
  /** From the centre leg, in metres. */
  from: number
  to: number
  /** Field at both faces, as ampere turns over those of one layer. */
  before: number
  after: number
  watts: number
}
export type Coil = {
  slices: Slice[]
  /** Everything between two layers: `safe` where primary meets secondary. */
  papers: { from: number; to: number; field: number; safe: boolean }[]
  depth: number
  copper: number
  /** Seen from the primary, in henry. */
  leakage: number
}

/** Loss of a sheet between the fields h1 and h2 (rms), in W/m². */
function sheetLoss(h1: number, h2: number, thick: number) {
  const v = thick / SKIN
  const below = Math.cosh(2 * v) - Math.cos(2 * v)
  const skin = (Math.sinh(2 * v) + Math.sin(2 * v)) / below
  const near = (Math.sinh(v) * Math.cos(v) + Math.cosh(v) * Math.sin(v)) / below
  return ((h1 ** 2 + h2 ** 2) * skin - 4 * h1 * h2 * near) / (SIGMA * SKIN)
}

/** Many thin strands: an even current, plus eddy currents in each strand. */
function litzLoss(h1: number, h2: number, thick: number, extra: number) {
  const even = (((h1 - h2) * extra) ** 2) / (SIGMA * FILL * thick)
  const eddy = (FILL * thick * SIGMA * (OMEGA * MU0 * STRAND) ** 2 * (h1 ** 2 + h1 * h2 + h2 ** 2)) / 48
  return even + eddy
}

export function wind(order: readonly Layer[], paperMm: number, henry: number): Coil {
  const turns = order.length / 2
  const thickP = litz(turns)
  const area = TURN * WIDTH
  const perLayer = SECONDARY_AMPS / WIDTH
  const extra = (primaryAmps(henry) * RATIO) / SECONDARY_AMPS
  const slices: Slice[] = []
  const papers: Coil['papers'] = []
  let at = 0
  let field = 0
  let energy = 0
  order.forEach((layer, i) => {
    if (i > 0) {
      const safe = order[i - 1] !== layer
      const thick = safe ? paperMm / 1000 : FILM
      papers.push({ from: at, to: at + thick, field, safe })
      energy += field ** 2 * thick
      at += thick
    }
    const thick = layer === 'p' ? thickP : FOIL
    const after = field + (layer === 'p' ? 1 : -1)
    energy += (thick * (field ** 2 + field * after + after ** 2)) / 3
    const watts = area * (layer === 'p' ? litzLoss(field * perLayer, after * perLayer, thick, extra) : sheetLoss(field * perLayer, after * perLayer, thick))
    slices.push({ layer, from: at, to: at + thick, before: field, after, watts })
    at += thick
    field = after
  })
  return {
    slices,
    papers,
    depth: at,
    copper: slices.reduce((sum, s) => sum + s.watts, 0),
    leakage: ((MU0 * TURN) / WIDTH) * RATIO ** 2 * energy,
  }
}

/** The highest hill, in layers that push the same way without an answer between them. */
export const topOf = (order: readonly Layer[]) => {
  let field = 0
  return order.reduce((top, layer) => {
    field += layer === 'p' ? 1 : -1
    return Math.max(top, Math.abs(field))
  }, 0)
}
/** How often primary and secondary meet, each time with full insulation between them. */
export const boundaries = (order: readonly Layer[]) => order.filter((l, i) => i > 0 && l !== order[i - 1]).length
