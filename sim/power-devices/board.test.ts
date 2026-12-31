import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { FLOWS, JOINTS, PINS, WIRES } from '../../src/games/power-devices/board.ts'
import { hasJoints, isDrawn, sameNet, through, type Netlist } from '../wires.ts'

/** The netlist that `run.py` simulates and checks against its own deck. */
const { netlist }: { netlist: Netlist } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

test('every connection in the boost stage is the one simulated, diode included', () => {
  sameNet(netlist, PINS, WIRES)
  hasJoints(WIRES, JOINTS)
})

test('current takes the way the switch and the diode allow', () => {
  // The input gives its current out of the first pin, so there it runs backwards.
  assert.deepEqual(through(FLOWS.coil, PINS), ['+coil', '-input'])
  assert.deepEqual(through(FLOWS.switch, PINS), ['+switch'])
  assert.deepEqual(through(FLOWS.diode, PINS), ['+diode'])
  assert.deepEqual(through(FLOWS.back, PINS), [])
  assert.deepEqual(through(FLOWS.capacitor, PINS), ['+capacitor'])
  assert.deepEqual(through(FLOWS.load, PINS), ['+load'])
  for (const path of Object.values(FLOWS)) isDrawn(path, PINS, WIRES)
})
