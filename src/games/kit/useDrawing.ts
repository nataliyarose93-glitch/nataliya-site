import { useReducedMotion, useSim } from './hooks'

/** The finished picture stays for a moment before anything is said about it. */
const PAUSE = 0.7

/**
 * Draws a picture once, from the moment `from` to `span`, and calls `onEnd` after `seconds`. Returns how far
 * it is, or nothing while it is not `running`. Without motion it is complete at once.
 */
export function useDrawing(running: boolean, from: number, span: number, seconds: number, onEnd: () => void) {
  const still = useReducedMotion()
  const { t } = useSim(running, () => ({ t: 0 }), (s, dt) => {
    s.t += dt
    if (s.t < seconds) return
    s.t = 0
    onEnd()
  })
  return !running ? undefined : still ? span : Math.min(span, from + ((span - from) * t) / (seconds - PAUSE))
}
