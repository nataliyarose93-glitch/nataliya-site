import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BOARD, FLOWS, JOINTS, PINS, WIRES } from '../../src/games/flyback/board.ts'
import { hasJoints, isDrawn, sameNet, through, type Netlist } from '../wires.ts'

/** The netlist that `run.py` simulates and checks against its own deck. */
const { netlist }: { netlist: Netlist } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

test('every connection in the flyback is the one simulated, dots and diode included', () => {
  sameNet(netlist, PINS, WIRES)
  hasJoints(WIRES, JOINTS)
})

test('no wire crosses the core', () => {
  for (const wire of WIRES) {
    const side = wire.map(([x]) => Math.sign(x - BOARD.core))
    assert.ok(side.every((s) => s === side[0] && s !== 0))
  }
})

test('current takes the way the switch, the dots and the diode allow', () => {
  // The bus gives its current out of the first pin, so there it runs backwards.
  assert.deepEqual(through(FLOWS.store, PINS), ['+primary', '+switch', '-bus'])
  // It went into the dot on the left, so it goes on into the dot on the right.
  assert.deepEqual(through(FLOWS.release, PINS), ['+diode', '+secondary'])
  assert.deepEqual(through(FLOWS.capacitor, PINS), ['+capacitor'])
  assert.deepEqual(through(FLOWS.load, PINS), ['+load'])
  for (const path of Object.values(FLOWS)) isDrawn(path, PINS, WIRES)
})
