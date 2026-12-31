import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { JSDOM } from 'jsdom'
import type { Root } from 'react-dom/client'
import { createServer } from 'vite'
import type { RoundProps } from '../../src/games/kit/Game.tsx'
import type { Problem } from '../../src/games/kit/problem.ts'

/* The rules every level's calculation follows, on a tiny one: how much is n + 1? */

const { window } = new JSDOM('<!doctype html><main></main>', { pretendToBeVisual: false })
let queue = new Map<number, (now: number) => void>()
let now = 0
let id = 0
Object.assign(window, { matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }) })
Object.assign(globalThis, {
  window,
  document: window.document,
  HTMLElement: window.HTMLElement,
  requestAnimationFrame: (run: (now: number) => void) => (queue.set(++id, run), id),
  cancelAnimationFrame: (key: number) => queue.delete(key),
})
Object.defineProperty(globalThis, 'performance', { value: { now: () => now }, configurable: true })

const vite = await createServer({ appType: 'custom', logLevel: 'error', server: { middlewareMode: true, ws: false }, optimizeDeps: { noDiscovery: true } })
const { Game } = (await vite.ssrLoadModule('/src/games/kit/Game.tsx')) as typeof import('../../src/games/kit/Game.tsx')
const { Solve } = (await vite.ssrLoadModule('/src/games/kit/Solve.tsx')) as typeof import('../../src/games/kit/Solve.tsx')
const { createElement: h } = await import('react')
const { createRoot } = await import('react-dom/client')

let root: Root | undefined
after(() => {
  root?.unmount()
  return vite.close()
})

const problem: Problem<number> = {
  question: 'n + 1',
  tasks: [10, 20, 30],
  given: (n) => [{ what: 'n', value: String(n) }],
  asks: [{ id: 'sum', label: 'sum', unit: '', help: [() => 'first', () => 'second', (n) => `${n} + 1`] }],
  judge: (n, { sum }) =>
    sum === n + 1 ? { kind: 'right', text: 'yes' }
    : sum === n + 2 ? { kind: 'near', text: 'nearly' }
    : { kind: 'wrong', ask: 'sum', title: 'no', text: 'not that' },
  formula: 'n + 1',
  button: 'go',
}
const phases: string[] = []
let stars: number[] = []
const View = ({ live, miss, win }: RoundProps) =>
  h(Solve<number>, {
    problem, live, seconds: 0.05, onMiss: miss, done: 'on', onDone: () => win(),
    children: (n, values, phase) => {
      phases.push(phase)
      return h('i', { id: 'picture' }, `${n} ${phase} ${values.sum ?? ''}`)
    },
  })

const redraw = () => new Promise<void>((done) => setTimeout(done, 20))
const find = (selector: string) => window.document.querySelector<HTMLElement>(selector)
const text = (selector: string) => find(selector)?.textContent ?? ''
const press = async (selector: string) => {
  find(selector)!.click()
  await redraw()
}
const run = async () => {
  for (let n = 0; n < 8; n++) {
    now += 16
    const due = [...queue.values()]
    queue = new Map()
    for (const tick of due) tick(now)
    await redraw()
  }
}
const type = async (value: number) => {
  for (const key of String(value)) {
    const keys = [...window.document.querySelectorAll<HTMLElement>('.t-keys button')]
    keys.find((k) => k.textContent === key)!.click()
    await redraw()
  }
}
const n = () => Number(text('.s-brief strong'))

beforeEach(async () => {
  root?.unmount()
  queue = new Map()
  stars = []
  root = createRoot(window.document.querySelector('main')!)
  const won = { title: 'won', text: '' }
  root.render(
    h(Game, {
      title: 'test',
      // The first round has no card, so its right answer leads straight to the second.
      rounds: [{ id: 'a', name: 'a', goals: ['a'], View }, { id: 'b', name: 'b', goals: ['b'], View, won }],
      onComplete: (r) => stars.push(r.stars),
    }),
  )
  await redraw()
})

test('nothing runs before there is an answer, and a right one goes on', async () => {
  assert.equal((find('.t-answer .g-btn') as HTMLButtonElement).disabled, true)
  await run()
  assert.match(text('#picture'), /ask/)
  for (const goal of ['a', 'b']) {
    assert.equal(text('.g-goal'), goal)
    await type(n() + 1)
    await press('.t-answer .g-btn')
    assert.match(text('#picture'), /run/)
    await run()
    assert.match(text('#picture'), /right/)
    assert.deepEqual(stars, [])
    await press('.t-result .g-btn')
  }
  assert.equal(text('.g-card h3'), 'won')
  assert.deepEqual(stars, [3])
})

test('a miss has no way on: other numbers, one more line of help each time, and it counts', async () => {
  let before = n()
  for (const help of [['first'], ['first', 'second'], ['second', /\d+ \+ 1/], ['second', /\d+ \+ 1/]]) {
    await type(99)
    await press('.t-answer .g-btn')
    await run()
    assert.match(text('#picture'), /wrong 99/, 'the answer stays on the picture')
    assert.equal(text('.t-result h3'), 'no')
    await press('.t-result .g-btn')
    assert.equal(text('.g-goal'), 'a')
    assert.notEqual(n(), before)
    before = n()
    const lines = [...window.document.querySelectorAll('.t-hint li')].map((l) => l.textContent!)
    assert.equal(lines.length, help.length)
    for (const [i, want] of help.entries()) assert.match(lines[i], new RegExp(want))
  }
  for (let i = 0; i < 2; i++) {
    await type(n() + 1)
    await press('.t-answer .g-btn')
    await run()
    await press('.t-result .g-btn')
  }
  assert.deepEqual(stars, [1])
})

test('nearly right costs nothing, keeps the numbers, and the next key starts over', async () => {
  const task = n()
  for (let i = 0; i < 2; i++) {
    await type(task + 2)
    await press('.t-answer .g-btn')
    assert.match(text('#picture'), /near/)
    assert.equal(text('.t-hint'), 'nearly')
    assert.equal(n(), task)
  }
  await type(task + 1)
  assert.equal(text('#picture'), `${task} near ${task + 1}`)
  await press('.t-answer .g-btn')
  await run()
  assert.match(text('#picture'), /right/)
})
