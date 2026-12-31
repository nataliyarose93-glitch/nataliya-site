import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { LOOPS, PINS, SLOTS, WIRES, type Loop } from '../../src/games/inductor/board.ts'
import type { Place } from '../../src/games/inductor/physics.ts'
import { hasJoints, isDrawn, sameNet, through, type Netlist } from '../wires.ts'

const ref: { netlist: Netlist; places: { name: string; diode: [string, string] | null }[] } =
  JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

const withValve = (place: Place) => ({ pins: { ...PINS, valve: SLOTS[place].pins }, wires: [...WIRES, ...SLOTS[place].wires] })

test('without a valve, every connection drawn is the one simulated', () => {
  sameNet(ref.netlist, PINS, WIRES)
  hasJoints(WIRES, [])
})

for (const { name, diode } of ref.places.filter((p) => p.diode))
  test(`valve at "${name}": every connection drawn is the one simulated`, () => {
    const [place, way] = name.split(' ') as [Place, string]
    const { pins, wires } = withValve(place)
    // The pin towards supply plus comes first. The arrow points there when it is up, so that is the cathode.
    const [first, second] = way === 'up' ? [...diode!].reverse() : diode!
    sameNet([...ref.netlist, ['valve', first, second]], pins, wires)
    hasJoints(wires, SLOTS[place].joints)
  })

/** Leaves the battery at plus, so it goes through it from minus to plus. */
const PASSES: Record<Loop, { place?: Place; parts: string[] }> = {
  closed: { parts: ['+coil', '+lamp', '+switch', '-battery'] },
  // Backwards through the valve's pins is upwards, the way its arrow points when it is up.
  round: { place: 'coil', parts: ['+coil', '+lamp', '-valve'] },
  shortSupply: { place: 'supply', parts: ['+valve', '-battery'] },
  shortCoil: { place: 'coil', parts: ['+switch', '+valve', '-battery'] },
  stuck: { place: 'switch', parts: ['+coil', '+lamp', '+valve', '-battery'] },
}
for (const [loop, { place, parts }] of Object.entries(PASSES))
  test(`the current of "${loop}" goes the right way through the right parts`, () => {
    const { pins, wires } = place ? withValve(place) : { pins: PINS, wires: WIRES }
    assert.deepEqual(through(LOOPS[loop as Loop], pins), parts.sort())
    isDrawn(LOOPS[loop as Loop], pins, wires)
  })
