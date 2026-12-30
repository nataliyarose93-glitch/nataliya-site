/** A place on a circuit drawing. Boards have no React in them, so `npm test` can compare them with a netlist. */
export type Point = [number, number]

export const line = (points: Point[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')
