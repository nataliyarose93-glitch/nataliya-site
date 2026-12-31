import type { ReactNode } from 'react'
import { Pause } from './Pause'
import type { Playhead } from './usePlayhead'
import './panel.css'

type Props = {
  /** What happens at this moment, and the colour that goes with it. */
  state: string
  tone: string
  playhead?: Playhead
  children: ReactNode
}

/** A drawing that follows a `Scope`, with what it does in words and a button to stop it. */
export const Panel = ({ state, tone, playhead, children }: Props) => (
  <div className="g-panel br-bench">
    <p className={`br-state is-${tone}`}>
      <span>{state}</span>
      {playhead ? <Pause head={playhead} /> : null}
    </p>
    {children}
    <small className="br-colours">颜色只表示电流走哪条路，不是电线的颜色</small>
  </div>
)
