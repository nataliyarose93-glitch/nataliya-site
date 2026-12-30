import type { ReactNode } from 'react'
import type { Playhead } from './usePlayhead'
import './see.css'

type Props = {
  /** What happens at this moment, in one line. */
  state: string
  tone?: 'on' | 'off'
  /** Without power there is nothing to pause. */
  playhead?: Playhead
  children: ReactNode
}

/** The panel with the circuit, beside a `Scope` in a `g-stage s-stage`. */
export const Bench = ({ state, tone, playhead, children }: Props) => (
  <div className="g-panel s-bench">
    <p className={`s-state${tone ? ` is-${tone}` : ''}`}>
      <span>{state}</span>
      {playhead ? (
        <button type="button" className="s-pause" aria-label={playhead.paused ? '继续放' : '停住'} onClick={playhead.toggle}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={playhead.paused ? 'M7 4l13 8 -13 8z' : 'M6 4h4v16H6zM14 4h4v16h-4z'} />
          </svg>
        </button>
      ) : null}
    </p>
    {children}
  </div>
)
