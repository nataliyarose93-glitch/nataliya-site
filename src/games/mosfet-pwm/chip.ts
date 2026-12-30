/** A small converter chip with little copper around it, °C per watt. */
export const CHIP_THERMAL = 200

export const showRipple = (v: number) => (v >= 0.01 ? `${(v * 1e3).toFixed(0)} mV` : `${(v * 1e3).toFixed(1)} mV`)
