import { useMemo, useSyncExternalStore } from 'react'
import { TESTS, type TestCard } from '../data/tests'
import { STAGE_BY_ID, type Stage } from '../data/workflow'

export type Route =
  | { view: 'home'; section?: string }
  | { view: 'stage'; stage: Stage; section?: string }
  | { view: 'test'; test: TestCard; section?: string }
  | { view: 'missing' }

export const href = {
  home: '#/',
  workflow: '#/workflow',
  tests: '#/tests',
  stage: (id: string, section?: string) => `#/stage/${id}${section ? `/${section}` : ''}`,
  test: (id: string, section?: string) => `#/test/${id}${section ? `/${section}` : ''}`,
}

function parse(hash: string): Route {
  const [kind, id, section] = hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  switch (kind) {
    case undefined:
      return { view: 'home' }
    case 'workflow':
      return { view: 'home', section: 'workflow' }
    case 'tests':
    // `#bench` was the catalogue anchor before routing existed.
    case 'bench':
      return { view: 'home', section: 'tests' }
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
let hash = window.location.hash

function subscribe(notify: () => void) {
  const onHash = () => {
    positions.set(entry.key, window.scrollY)
    entry = claimEntry()
    hash = window.location.hash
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

/** Scrolls to the remembered position, the routed section, or the top. */
export function applyScroll(section?: string) {
  const saved = entry.known ? positions.get(entry.key) : undefined
  if (saved !== undefined) {
    window.scrollTo({ top: saved, behavior: 'instant' })
    return
  }
  scrollToSection(section, 'instant')
}

export function scrollToSection(section: string | undefined, behavior: ScrollBehavior) {
  const target = section ? document.getElementById(`section-${section}`) : null
  if (target) target.scrollIntoView({ behavior, block: 'start' })
  else window.scrollTo({ top: 0, behavior })
}
