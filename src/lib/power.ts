import { useSyncExternalStore } from 'react'
import { snapPower } from '../data/power'

const KEY = 'nataliya:power'

function load() {
  try {
    return snapPower(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
  } catch {
    return null
  }
}

let power = load()
const listeners = new Set<() => void>()

function publish(next: number | null) {
  power = next
  for (const notify of listeners) notify()
}

function onStorage(e: StorageEvent) {
  if (e.key === KEY || e.key === null) publish(load())
}

function subscribe(notify: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage)
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}

export function choosePower(watts: number) {
  publish(snapPower(watts))
  try {
    localStorage.setItem(KEY, String(power))
  } catch {
    // The choice still works for this visit when storage is unavailable.
  }
}

/** The power picked on the home page, in W, or nothing before the first pick. Shared by every open tab of this browser. */
export const usePower = () => useSyncExternalStore(subscribe, () => power)
