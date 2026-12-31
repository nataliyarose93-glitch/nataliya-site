import { useRef, useState } from 'react'
import { useReducedMotion, useSim } from './hooks'

/** How long the picture stays put after the player lets go of the waveform. */
const LINGER = 1.2

/**
 * The moment a `Scope` and the drawing beside it both show. It sweeps over `span` in `seconds`, over and
 * over, and stands still while the player holds it. With reduced motion it only moves by hand. `loop` keeps
 * it on one stretch, to talk about that.
 */
export function usePlayhead(live: boolean, span: number, seconds: number, from = 0, loop?: { from: number; to: number }) {
  const [paused, setPaused] = useState(useReducedMotion())
  const asked = useRef<number>(undefined)
  const steps = useRef(0)
  const held = useRef(false)
  const { at } = useSim(live, () => ({ at: from, wait: 0 }), (s, dt) => {
    if (asked.current !== undefined || steps.current !== 0) {
      s.at = Math.max(0, Math.min(span, (asked.current ?? s.at) + steps.current))
      s.wait = LINGER
      asked.current = undefined
      steps.current = 0
    }
    if (held.current || paused) return
    if (s.wait > 0) s.wait -= dt
    else s.at = (s.at + (dt * span) / seconds) % span
    if (loop && s.wait <= 0 && (s.at < loop.from || s.at >= loop.to)) s.at = loop.from
  })
  return {
    at,
    paused,
    toggle: () => setPaused(!paused),
    hold: (t: number) => {
      asked.current = t
      held.current = true
    },
    /** Several can come in before the next frame, and each counts. */
    nudge: (by: number) => {
      steps.current += by
    },
    release: () => {
      held.current = false
    },
  }
}

export type Playhead = ReturnType<typeof usePlayhead>
