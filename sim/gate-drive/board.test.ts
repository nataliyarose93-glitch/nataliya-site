import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { flowOf, innerPath, JOINTS, PINS, WIRES } from '../../src/games/gate-drive/board.ts'
import { hasJoints, isDrawn, sameNet, through, type Netlist } from '../wires.ts'

/** The netlist that `run.py` simulates and checks against its own deck. */
const { netlist }: { netlist: Netlist } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

test('every connection in the leg is the one simulated, diodes and gates included', () => {
  sameNet(netlist, PINS, WIRES)
  hasJoints(WIRES, JOINTS)
})

test('current takes the way the switches and the diodes allow', () => {
  assert.deepEqual(through(flowOf.load, PINS), ['+load'])
  // Drawn from the top down. While the upper switch or its diode carries the coil, the dots run the other way.
  assert.deepEqual(through(flowOf.upper(false), PINS), ['+upper', '-bus'])
  assert.deepEqual(through(flowOf.upper(true), PINS), ['-bus', '-upperDiode'])
  assert.deepEqual(through(flowOf.lower(false), PINS), ['+lower'])
  assert.deepEqual(through(flowOf.lower(true), PINS), ['-lowerDiode'])
  for (const arm of ['upper', 'lower'] as const) {
    assert.deepEqual(through(flowOf.gate(arm), PINS), [`+${arm}Resistor`])
    isDrawn(flowOf.gate(arm), PINS, WIRES)
    for (const diode of [false, true]) isDrawn(flowOf[arm](diode), PINS, WIRES)
    // The capacitance inside the switch runs from its drain to its gate and is no wire.
    const inner = innerPath(arm)
    assert.throws(() => isDrawn(inner, PINS, WIRES))
  }
  isDrawn(flowOf.load, PINS, WIRES)
})
