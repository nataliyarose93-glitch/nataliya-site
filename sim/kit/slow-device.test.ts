import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { after, beforeEach, test } from 'node:test'
import { JSDOM } from 'jsdom'
import type { Root } from 'react-dom/client'
import { createServer } from 'vite'
import type { RoundProps } from '../../src/games/kit/Game.tsx'

/*
 * On a slow device the browser can run many frames before React redraws. Here that gap is as long as
 * a test wants: `frames` runs the clock with no redraw in between, `redraw` lets React catch up.
 */

const { window } = new JSDOM('<!doctype html><main></main>', { pretendToBeVisual: false })
let queue = new Map<number, (now: number) => void>()
let now = 0
let id = 0
Object.assign(window, {
  matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
})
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
const { useSim } = (await vite.ssrLoadModule('/src/games/kit/hooks.ts')) as typeof import('../../src/games/kit/hooks.ts')
const { createElement: h, useState } = await import('react')
const { createRoot } = await import('react-dom/client')
const { flushSync } = await import('react-dom')

let root: Root | undefined
after(() => {
  root?.unmount()
  return vite.close()
})

const frames = (count: number) => {
  for (let n = 0; n < count; n++) {
    now += 16
    const due = [...queue.values()]
    queue = new Map()
    for (const run of due) run(now)
  }
}
const redraw = () => new Promise<void>((done) => setTimeout(done, 20))
const text = (selector: string) => window.document.querySelector(selector)?.textContent ?? ''

/** Every tick of the round below: the step it was called with, and whether the round was still running. */
let ticks: { step: number; live: boolean; going: boolean }[] = []
let wins = 0
let tap = () => {}

/** Each step takes four ticks, and then waits for the player, like a round with a start button. */
function Round({ step, nextStep, win, live }: RoundProps) {
  const [going, setGoing] = useState(true)
  const [, setTaps] = useState(0)
  tap = () => flushSync(() => setTaps((n) => n + 1))
  const s = useSim(live, () => ({ done: 0 }), (s) => {
    ticks.push({ step, live, going })
    if (!going) return
    s.done += 1
    if (s.done < 4) return
    s.done = 0
    setGoing(false)
    if (step === 2) return win()
    nextStep()
  })
  return h('button', { id: 'go', onClick: () => setGoing(true) }, `${step} ${s.done} ${going}`)
}

const press = (selector: string) => window.document.querySelector<HTMLElement>(selector)!.click()

beforeEach(async () => {
  root?.unmount()
  queue = new Map()
  ticks = []
  wins = 0
  root = createRoot(window.document.querySelector('main')!)
  const won = { title: 'won', text: '' }
  root.render(
    h(Game, {
      title: 'test',
      rounds: [{ id: 'only', name: 'only', goals: ['first', 'second', 'third'], View: Round, won }],
      onComplete: () => (wins += 1),
    }),
  )
  await redraw()
})

/** Plays with `slow` frames in each redraw, until the goal line or the card says `until`. */
async function play(slow: number, until: () => boolean) {
  for (let n = 0; n < 50 && !until(); n++) {
    frames(slow)
    await redraw()
  }
  assert.ok(until(), `stuck at ${text('.g-goal')} ${text('#go')}`)
}

for (const slow of [1, 2, 7, 900])
  test(`${slow} frames per redraw: each step ends once, and the next one waits for the player`, async () => {
    for (const [step, goal] of ['second', 'third'].entries()) {
      await play(slow, () => text('.g-goal') === goal)
      frames(slow)
      await redraw()
      assert.equal(text('.g-goal'), goal)
      assert.equal(text('#go'), `${step + 1} 0 false`)
      press('#go')
      await redraw()
    }
    await play(slow, () => text('.g-card h3') === 'won')
    frames(slow)
    await redraw()
    assert.equal(wins, 1)
    for (const step of [0, 1, 2]) assert.equal(ticks.filter((t) => t.step === step && t.going).length, 4, `ticks in step ${step}`)
    assert.ok(ticks.every((t) => t.live), 'the clock ran on after the win')
  })

test('after a tap that redraws the round at once, the clock goes on with the new step', async () => {
  await play(1, () => ticks.length === 3)
  frames(1)
  assert.equal(ticks.length, 4)
  tap()
  frames(900)
  assert.deepEqual(ticks.slice(4), [{ step: 1, live: true, going: false }])
  await redraw()
  assert.equal(text('.g-goal'), 'second')
  assert.equal(text('#go'), '1 0 false')
})

test('every game runs on the clock of the kit, so all of them are covered', () => {
  const own = (readdirSync(new URL('../../src/games/', import.meta.url), { recursive: true }) as string[])
    .filter((file) => /\.tsx?$/.test(file) && !/^kit[\\/]/.test(file))
    .filter((file) => /requestAnimationFrame|setInterval|setTimeout/.test(readFileSync(new URL(`../../src/games/${file}`, import.meta.url), 'utf8')))
  assert.deepEqual(own, [])
})
