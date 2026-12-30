/**
 * Magnetic parts for levels 16 to 18: a ferrite core that saturates, its gap, the winding, the
 * losses and the temperature. SI units, °C for temperatures. No React. `sim/magnetics` checks it.
 *
 * Values are typical of a power ferrite and of common core sizes. They are not one maker's part.
 */

export const MU0 = 4e-7 * Math.PI

export type Core = {
  /** Cross-section of the centre leg, m². */
  area: number
  /** Length of the closed path inside the ferrite, m. */
  path: number
  /** Ferrite volume, m³. */
  volume: number
  /** Room for wire inside the former: across the layers and along the leg, m. */
  window: { depth: number; height: number }
  /** Average length of one turn, m. */
  turnLength: number
}

/* —— Flux —— */

const PERMEABILITY = 2200
/** How gently the ferrite saturates, T. */
const KNEE = 0.013
/** Where the knee ends. A hot ferrite saturates earlier. */
const kneeAt = (celsius: number) => 0.419 + 1.33e-3 * (100 - celsius)

/**
 * Field in the ferrite, A/m, for a flux density in T. Straight up to the knee; beyond it the
 * ferrite helps no more than air does.
 */
export function field(b: number, celsius = 100): number {
  const size = Math.abs(b)
  const past = (size - kneeAt(celsius)) / KNEE
  const extra = past > 30 ? past : Math.log1p(Math.exp(past))
  return Math.sign(b) * (size / PERMEABILITY + (1 - 1 / PERMEABILITY) * KNEE * extra) / MU0
}

/** Flux density where the inductance of a closed core has fallen to about half, T. */
export const saturation = (celsius = 100) => kneeAt(celsius) - KNEE * Math.log(PERMEABILITY)

/** Flux spreads at the gap, as if each side of the leg were wider by one gap length. */
const gapArea = (core: Core, gap: number) => (Math.sqrt(core.area) + gap) ** 2

/** Ampere-turns that the gap needs for one tesla in the core. */
const gapShare = (core: Core, gap: number) => (gap * core.area) / (MU0 * gapArea(core, gap))

/**
 * Flux density where the inductance of this core with this gap has fallen to half, T. A gap hides
 * the first part of the bend, so this lies a little above `saturation`.
 */
export function fullAt(core: Core, gap: number, celsius = 100): number {
  const share = Math.min(0.5, 1 / PERMEABILITY + (MU0 * gapShare(core, gap)) / core.path)
  return kneeAt(celsius) + KNEE * Math.log(share / (1 - share))
}

/** Current in A that a flux density in T takes. */
export const currentFor = (core: Core, turns: number, gap: number, b: number, celsius = 100) =>
  (field(b, celsius) * core.path + b * gapShare(core, gap)) / turns

/** Flux density in T at a given current. */
export function fluxAt(core: Core, turns: number, gap: number, amps: number, celsius = 100): number {
  let lo = 0
  let hi = 1
  const size = Math.abs(amps)
  while (currentFor(core, turns, gap, hi, celsius) < size) hi *= 2
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2
    if (currentFor(core, turns, gap, mid, celsius) < size) lo = mid
    else hi = mid
  }
  return Math.sign(amps) * hi
}

/** Inductance at small current, H. */
export const inductance = (core: Core, turns: number, gap: number) =>
  (turns ** 2 * core.area) / (core.path / (MU0 * PERMEABILITY) + gapShare(core, gap))

/** Peak-to-peak flux density from a constant voltage held for some seconds, T. True for any gap. */
export const fluxSwing = (core: Core, turns: number, volts: number, seconds: number) =>
  (volts * seconds) / (turns * core.area)

/**
 * Lowest flux density of one switching period, once the average current is `amps`. The voltage
 * fixes the swing and the load fixes the average; saturation only bends the current in between.
 */
export function valley(core: Core, turns: number, gap: number, amps: number, swing: number, celsius = 100): number {
  const middle = fluxAt(core, turns, gap, amps, celsius)
  if (Math.abs(middle) + swing / 2 < saturation(celsius) - 3 * KNEE) return middle - swing / 2
  const STEPS = 16
  const average = (from: number) => {
    let sum = 0
    for (let i = 0; i <= STEPS; i++) {
      const weight = i === 0 || i === STEPS ? 1 : i % 2 ? 4 : 2
      sum += weight * currentFor(core, turns, gap, from + (swing * i) / STEPS, celsius)
    }
    return sum / (3 * STEPS)
  }
  let lo = middle - swing
  let hi = middle
  for (let i = 0; i < 26; i++) {
    const mid = (lo + hi) / 2
    if (average(mid) < amps) lo = mid
    else hi = mid
  }
  return hi
}

/* —— Winding —— */

/** Fine strands, so that high-frequency current can use all of the copper. */
export const STRAND = 0.1e-3
/** Copper in the cross-section of a bundle. The rest is enamel, wrapping and air. */
const COPPER_SHARE = 0.5

export const copperArea = (diameter: number) => (COPPER_SHARE * Math.PI * diameter ** 2) / 4
export const resistivity = (celsius: number) => 1.72e-8 * (1 + 0.00393 * (celsius - 20))

/** Turns side by side along the leg, and the layers they need. */
export function packing(core: Core, turns: number, diameter: number) {
  const perLayer = Math.floor(core.window.height / diameter + 1e-6)
  const room = Math.floor(core.window.depth / diameter + 1e-6)
  const layers = perLayer > 0 ? Math.ceil(turns / perLayer) : Infinity
  return { perLayer, layers, room, fits: layers <= room }
}

export const windingOhms = (core: Core, turns: number, diameter: number, celsius: number) =>
  (resistivity(celsius) * turns * core.turnLength) / copperArea(diameter)

/**
 * How many times the resistance grows for current at `f`: each strand sits in the field of all the
 * others. Holds while a strand is thinner than the skin depth, and leaves out the stray field
 * right next to the gap. `turns` are the turns between zero field and full field: all of them in an
 * inductor, one section of the winding in an interleaved transformer.
 */
export function acFactor(core: Core, turns: number, diameter: number, f: number, celsius: number): number {
  const strands = copperArea(diameter) / ((Math.PI * STRAND ** 2) / 4)
  const w = 2 * Math.PI * f
  return 1 + (Math.PI * w * MU0 * turns * strands) ** 2 * STRAND ** 6 / (768 * (resistivity(celsius) * core.window.height) ** 2)
}

/* —— Loss and temperature —— */

/** Core loss per volume, W/m³, for a sine wave of peak flux density `b` at about 100 °C. */
export const lossDensity = (f: number, b: number) => 375e3 * (f / 100e3) ** 1.5 * (b / 0.2) ** 2.6

/** Rise above the air per watt, K/W, for a core in still air. A rule of thumb. */
export const thermalResistance = (core: Core) => 53 * (core.volume * 1e6) ** -0.54

/** A part this hot has failed. The numbers beyond it mean nothing. */
export const RUINED = 200

/** Temperature where loss and cooling balance. `loss` may depend on the temperature. */
export function settle(core: Core, ambient: number, loss: (celsius: number) => number): number {
  let t = ambient
  for (let i = 0; i < 40; i++) t += (Math.min(RUINED, ambient + thermalResistance(core) * loss(t)) - t) * 0.7
  return t
}
