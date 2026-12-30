/** Height of a voltage in the drawing. Low voltages get more room than their share, so 1 V stays visible under water. */
export function heightScale(height: number, top: number) {
  const bed = height - 26
  return (volts: number) => bed - (Math.max(0, volts) / top) ** 0.75 * (bed - 34)
}
