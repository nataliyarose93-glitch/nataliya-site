import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { FLOWS, JOINTS, LOOPS, PINS, WIRES } from '../../src/games/capacitor/board.ts'
import { hasJoints, isDrawn, sameNet, through, type Netlist } from '../wires.ts'

const ref: { netlist: Netlist } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

test('every connection drawn is the one simulated', () => {
  sameNet(ref.netlist, PINS, WIRES)
  hasJoints(WIRES, JOINTS)
})

test('the current goes the right way through the right parts', () => {
  assert.deepEqual(through(FLOWS.supply, PINS), ['+resistor', '+switch', '-supply'])
  assert.deepEqual(through(FLOWS.charge, PINS), ['+capacitor'])
  assert.deepEqual(through(FLOWS.computer, PINS), ['+computer'])
  assert.deepEqual(through(FLOWS.feed, PINS), ['+computer', '-capacitor'])
  assert.deepEqual(through(LOOPS.on, PINS), ['+computer', '+resistor', '+switch', '-supply'])
  for (const path of [...Object.values(FLOWS), ...Object.values(LOOPS)]) isDrawn(path, PINS, WIRES)
})
