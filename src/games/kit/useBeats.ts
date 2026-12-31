import { usePlayhead, type Playhead } from './usePlayhead'

/** A stretch of the waveform and how long it takes to play, so that short things can be seen. */
export type Beat = { from: number; to: number; seconds: number }

/** Plays the beats one after the other, over and over. */
export function useBeats<T extends Beat>(live: boolean, beats: T[], start: number) {
  const total = beats.reduce((sum, b) => sum + b.seconds, 0)
  const head = usePlayhead(live, total, total, start)

  let left = Math.min(head.at, total)
  let now = beats[beats.length - 1]
  for (const b of beats) {
    now = b
    if (left < b.seconds) break
    left -= b.seconds
  }
  const at = Math.min(now.to, now.from + (left / now.seconds) * (now.to - now.from))
  const playedAt = (t: number) => {
    let sum = 0
    for (const b of beats) {
      if (t < b.to) return sum + (Math.max(0, t - b.from) / (b.to - b.from)) * b.seconds
      sum += b.seconds
    }
    return total * (1 - 1e-6)
  }
  const mapped: Playhead = {
    ...head,
    at,
    hold: (t) => head.hold(playedAt(t)),
    nudge: (by) => head.nudge(playedAt(at + by) - Math.min(head.at, total)),
  }
  // A whole number of dots per round, so that nothing jumps at its end.
  return { head: mapped, now, charge: (Math.min(head.at, total) / total) * Math.round(total * 2.25) }
}
