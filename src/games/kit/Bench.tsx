import type { ReactNode } from 'react'
import type { Playhead } from './usePlayhead'
import './bench.css'

type Props = {
  /** What happens at this moment, and the colour that goes with it. */
  state: string
  tone: string
  playhead?: Playhead
  children: ReactNode
}

/** A drawing that follows a `Scope`, with what it does in words and a button to stop it. */
export const Bench = ({ state, tone, playhead, children }: Props) => (
  <div className="g-panel br-bench">
    <p className={`br-state is-${tone}`}>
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
    <small className="br-colours">颜色只表示电流走哪条路，不是电线的颜色</small>
  </div>
)
