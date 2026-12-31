import { useBeats } from '../kit/useBeats'
import { gap, openings, shorts, SPAN, stretches, type Setting, type Stretch } from './physics'

/** Seconds of play per second of circuit. */
const PACE = 8 / SPAN
const SHORT = 1.7

export type Beat = Omit<Stretch, 'push'> & { push: Stretch['push'] | 'short'; seconds: number }

/** What the screen plays, one after the other. Gaps run slower, or nobody would see them. */
export function beatsOf(s: Setting, until: number): Beat[] {
  const beats: Beat[] = stretches(s, until).map((p) => {
    const seconds = (p.to - p.from) * PACE
    return { ...p, seconds: p.push === 'idle' ? Math.min(Math.max(1.2, seconds), 5 * seconds) : seconds }
  })
  if (shorts(s)) {
    const from = beats[0].to
    beats.push({ from, to: from - gap(s), push: 'short', seconds: SHORT })
  }
  return beats
}

/** The playhead of the bridge. `lead` starts it that many seconds before a short. */
export function useSlowGaps(live: boolean, s: Setting, until: number, atShort?: number) {
  const beats = beatsOf(s, until)
  const total = beats.reduce((sum, b) => sum + b.seconds, 0)
  const start = shorts(s) && atShort !== undefined ? total - SHORT + atShort : 0.4
  return useBeats(live, beats, start)
}

/** What each pair of switches does at a moment. */
export function pairsAt(at: number, now: Beat, s: Setting) {
  const opening = openings(s).find((o) => at >= o.from && at < o.to)?.push
  const state = (pair: 'a' | 'b') =>
    now.push === 'short' ? (pair === 'a' ? 'opening' as const : 'on' as const)
    : now.push !== pair ? 'off' as const
    : opening === pair ? 'opening' as const : 'on' as const
  return { a: state('a'), b: state('b') }
}
