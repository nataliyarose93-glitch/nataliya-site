import type { Playhead } from './usePlayhead'
import './see.css'

/** Stops and starts a playhead. Goes beside the line that says what the circuit is doing. */
export const Pause = ({ head }: { head: Playhead }) => (
  <button type="button" className="s-pause" aria-label={head.paused ? '继续放' : '停住'} onClick={head.toggle}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={head.paused ? 'M7 4l13 8 -13 8z' : 'M6 4h4v16H6zM14 4h4v16h-4z'} />
    </svg>
  </button>
)
