import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'

const query = '(prefers-reduced-motion: reduce)'
const subscribe = (notify: () => void) => {
  const m = window.matchMedia(query)
  m.addEventListener('change', notify)
  return () => m.removeEventListener('change', notify)
}
export const useReducedMotion = () =>
  useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)

/**
 * The moving part of a round. `tick` runs once per frame with the elapsed seconds and changes
 * the state object in place; the component gets a copy to draw. A hidden tab pauses the game
 * instead of jumping ahead.
 *
 * A slow device can have several frames before React redraws. The clock then waits, so `tick` always
 * sees the step, the settings and the buttons that are on screen, and never runs after a win or a loss.
 */
export function useSim<S extends object>(running: boolean, initial: () => S, tick: (state: S, dt: number) => void): S {
  const [shown, show] = useState(initial)
  const state = useRef(shown)
  const latest = useRef(tick)
  const drawn = useRef(true)
  // Layout effects run together with the redraw. A plain effect can come a frame later.
  useLayoutEffect(() => {
    latest.current = tick
    drawn.current = true
  })
  useLayoutEffect(() => {
    if (!running) return
    let last = performance.now()
    let id = requestAnimationFrame(function frame(now) {
      if (drawn.current) {
        const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
        last = now
        drawn.current = false
        latest.current(state.current, dt)
        show({ ...state.current })
      }
      id = requestAnimationFrame(frame)
    })
    return () => cancelAnimationFrame(id)
  }, [running])
  return shown
}

/** Element size in CSS pixels, so that drawings keep their text undistorted. */
export function useSize<T extends Element>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const watch = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width, height })
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return [ref, size] as const
}

/** Moves `from` towards `to` with time constant `tau`, whatever the frame rate. */
export const ease = (from: number, to: number, dt: number, tau: number) =>
  to + (from - to) * Math.exp(-dt / tau)

/** A setting that a retry does not reset. `kept` comes with the round. */
export function useKept(kept: Map<string, number>, key: string, initial: number) {
  const [value, setValue] = useState(() => kept.get(key) ?? initial)
  const set = (v: number) => {
    kept.set(key, v)
    setValue(v)
  }
  return [value, set] as const
}

/** Brings the whole round up when `stage` changes, so that the controls held at the bottom of a low screen do not cover the waveform. */
export function useWaveInSight(stage: unknown) {
  useEffect(() => {
    const view = stage ? document.querySelector('.g:has(.is-counted) .g-view') : null
    if (view && view.getBoundingClientRect().bottom > window.innerHeight) view.scrollIntoView({ block: 'end' })
  }, [stage])
}

/** When `stage` changes, the button just pressed is gone. This hands the keyboard on to what replaced it. */
export function useHandOn(dock: RefObject<HTMLElement | null>, stage: number) {
  const before = useRef(stage)
  useEffect(() => {
    if (before.current === stage) return
    before.current = stage
    dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
  }, [dock, stage])
}
