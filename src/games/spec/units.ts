export const kw = (watts: number) => `${(watts / 1000).toFixed(1)}\u00a0kW`
export const amp = (a: number) => `${a.toFixed(1)}\u00a0A`
export const mf = (farads: number) => `${(farads * 1000).toFixed(1)}\u00a0mF`
export const ms = (halfCycles: number) => `${halfCycles * 10}\u00a0ms`
