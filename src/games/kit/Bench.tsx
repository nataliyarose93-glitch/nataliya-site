import type { ReactNode } from 'react'
import { Pause } from './Pause'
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
      {playhead ? <Pause head={playhead} /> : null}
    </p>
    {children}
  </div>
)
