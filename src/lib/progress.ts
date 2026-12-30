import { useSyncExternalStore } from 'react'
import { MOVED_LESSONS } from '../data/course'
import { hasGame } from '../levels'
import type { Stars } from '../levels/types'

const STARS_KEY = 'nataliya:stars'
/** Written before levels had games, when readers ticked lessons by hand. Only read now. */
const READ_KEY = 'nataliya:lessons-done'

export type Progress = {
  /** Best result of every passed level. */
  stars: ReadonlyMap<string, Stars>
  /** Levels ticked as read in the old version. They do not count as passed. */
  read: ReadonlySet<string>
}

function load(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

const isStars = (n: unknown): n is Stars => n === 1 || n === 2 || n === 3

function loadStars() {
  const saved = load(STARS_KEY)
  const pairs = saved && typeof saved === 'object' ? Object.entries(saved) : []
  return new Map(pairs.filter((pair): pair is [string, Stars] => isStars(pair[1])))
}

function loadRead() {
  const saved = load(READ_KEY)
  const ids = Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : []
  return new Set(ids.map((id) => (Object.hasOwn(MOVED_LESSONS, id) ? MOVED_LESSONS[id] : id)))
}

let best = loadStars()
let progress = snapshot()
const listeners = new Set<() => void>()

function snapshot(): Progress {
  return { stars: new Map([...best].filter(([id]) => hasGame(id))), read: loadRead() }
}

function publish(next: Map<string, Stars>) {
  best = next
  progress = snapshot()
  for (const notify of listeners) notify()
}

function onStorage(e: StorageEvent) {
  if (e.key === STARS_KEY || e.key === null) publish(loadStars())
}

function subscribe(notify: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage)
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}

/** Keeps the best result, including one another tab has just saved. */
export function recordStars(id: string, stars: Stars) {
  const next = new Map(best)
  for (const [key, n] of [...loadStars(), [id, stars] as const]) {
    if (n > (next.get(key) ?? 0)) next.set(key, n)
  }
  publish(next)
  try {
    localStorage.setItem(STARS_KEY, JSON.stringify(Object.fromEntries(next)))
  } catch {
    // Progress still works for this visit when storage is unavailable.
  }
}

/** Shared by every open tab of this browser. */
export const useProgress = () => useSyncExternalStore(subscribe, () => progress)
