import { useSyncExternalStore } from 'react'

const KEY = 'nataliya:lessons-done'

let done = read()
const listeners = new Set<() => void>()

function read(): ReadonlySet<string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return new Set(Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [])
  } catch {
    return new Set()
  }
}

function publish(next: ReadonlySet<string>) {
  done = next
  for (const notify of listeners) notify()
}

function onStorage(e: StorageEvent) {
  if (e.key === KEY || e.key === null) publish(read())
}

function subscribe(notify: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage)
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}

export function toggleLesson(id: string) {
  const next = new Set(done)
  if (!next.delete(id)) next.add(id)
  publish(next)
  try {
    localStorage.setItem(KEY, JSON.stringify([...next]))
  } catch {
    // Progress still works for this visit when storage is unavailable.
  }
}

/** Ids of finished lessons, shared by every open tab of this browser. */
export const useDoneLessons = () => useSyncExternalStore(subscribe, () => done)
