import { useMemo, useSyncExternalStore } from 'react'
import { LESSON_BY_ID, MOVED_LESSONS, type Lesson } from '../data/course'
import { TESTS, type TestCard } from '../data/tests'
import { STAGE_BY_ID, type Stage } from '../data/workflow'

export type Route =
  | { view: 'home'; section?: string }
  | { view: 'lesson'; lesson: Lesson; section?: string }
  | { view: 'start' }
  | { view: 'glossary'; section?: string }
  | { view: 'workflow' }
  | { view: 'tests' }
  | { view: 'stage'; stage: Stage; section?: string }
  | { view: 'test'; test: TestCard; section?: string }
  | { view: 'missing' }

export const href = {
  home: '#/',
  learn: '#/learn',
  lesson: (id: string, section?: string) => `#/learn/${id}${section ? `/${section}` : ''}`,
  start: '#/start',
  glossary: (term?: string) => `#/glossary${term ? `/${term}` : ''}`,
  workflow: '#/workflow',
  tests: '#/tests',
  stage: (id: string, section?: string) => `#/stage/${id}${section ? `/${section}` : ''}`,
  test: (id: string, section?: string) => `#/test/${id}${section ? `/${section}` : ''}`,
}

export function parse(hash: string): Route {
  // `#bench` was the catalogue anchor before routing existed; other bare anchors have no page.
  if (hash === '#bench') return { view: 'tests' }
  if (!hash.startsWith('#/')) return { view: 'home' }

  const [kind, id, section] = hash.slice(2).split('/').filter(Boolean)
  switch (kind) {
    case undefined:
      return { view: 'home' }
    case 'learn': {
      if (!id) return { view: 'home', section: 'course' }
      const lesson = LESSON_BY_ID.get(id)
      return lesson ? { view: 'lesson', lesson, section } : { view: 'missing' }
    }
    case 'start':
      return { view: 'start' }
    case 'glossary':
      return { view: 'glossary', section: id }
    case 'workflow':
      return { view: 'workflow' }
    case 'tests':
      return { view: 'tests' }
    case 'stage': {
      const stage = STAGE_BY_ID.get(id)
      return stage ? { view: 'stage', stage, section } : { view: 'missing' }
    }
    case 'test': {
      const test = TESTS.find((t) => t.id === id)
      return test ? { view: 'test', test, section } : { view: 'missing' }
    }
    default:
      return { view: 'missing' }
  }
}

/** Rewrites the address of a lesson that has moved, so old links land on its successor. */
function currentHash() {
  const [, id, rest = ''] = window.location.hash.match(/^#\/learn\/([^/]+)(\/.*)?$/) ?? []
  const target = id && Object.hasOwn(MOVED_LESSONS, id) ? MOVED_LESSONS[id] : undefined
  if (target) window.history.replaceState(window.history.state, '', href.lesson(target) + rest)
  return window.location.hash
}

/*
 * The browser restores scroll before React has rendered the previous view, so
 * back/forward would land at the wrong place. Positions are kept per history
 * entry instead, keyed by an id stored in history.state.
 */
const STORE_KEY = 'nataliya:scroll'
const positions = new Map<string, number>(readPositions())

function readPositions(): [string, number][] {
  try {
    return JSON.parse(sessionStorage.getItem(STORE_KEY) ?? '[]')
  } catch {
    return []
  }
}

function claimEntry(): { key: string; known: boolean } {
  const existing = (window.history.state as { key?: string } | null)?.key
  if (existing) return { key: existing, known: true }
  const key = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  window.history.replaceState({ key }, '')
  return { key, known: false }
}

window.history.scrollRestoration = 'manual'
let entry = claimEntry()
let hash = currentHash()

function subscribe(notify: () => void) {
  const onHash = () => {
    positions.set(entry.key, window.scrollY)
    entry = claimEntry()
    hash = currentHash()
    notify()
  }
  const onHide = () => {
    positions.set(entry.key, window.scrollY)
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify([...positions].slice(-50)))
    } catch {
      // Storage can be unavailable in private mode; scroll memory is optional.
    }
  }
  window.addEventListener('hashchange', onHash)
  window.addEventListener('pagehide', onHide)
  return () => {
    window.removeEventListener('hashchange', onHash)
    window.removeEventListener('pagehide', onHide)
  }
}

export function useRoute() {
  const current = useSyncExternalStore(subscribe, () => hash)
  const route = useMemo(() => parse(current), [current])
  return { route, hash: current }
}

/** Swaps the current history entry, so stepping through a list does not fill up Back. */
export function replaceRoute(target: string) {
  window.location.replace(target)
}

/** Scrolls to the remembered position, the routed section, or the top. */
export function applyScroll(section: string | undefined, behavior: ScrollBehavior) {
  const saved = entry.known ? positions.get(entry.key) : undefined
  if (saved !== undefined) {
    window.scrollTo({ top: saved, behavior: 'instant' })
    return
  }
  scrollToSection(section, behavior)
}

/** `auto` follows the stylesheet: smooth, or instant under reduced motion. */
export function scrollToSection(section: string | undefined, behavior: ScrollBehavior = 'auto') {
  const target = section ? document.getElementById(`section-${section}`) : null
  if (target) target.scrollIntoView({ behavior, block: 'start' })
  else window.scrollTo({ top: 0, behavior })
}
