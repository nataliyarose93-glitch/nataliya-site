import { useState } from 'react'
import { useSim } from './hooks'

/**
 * The player commits, the drawing shows for `seconds` what that does, and only then `onEnd` judges. Lock
 * the control while `running`.
 */
export function useTrial(live: boolean, seconds: number, onEnd: () => void) {
  const [running, setRunning] = useState(false)
  useSim(live && running, () => ({ t: 0 }), (s, dt) => {
    s.t += dt
    if (s.t < seconds) return
    s.t = 0
    setRunning(false)
    onEnd()
  })
  return { running, start: () => setRunning(true) }
}
