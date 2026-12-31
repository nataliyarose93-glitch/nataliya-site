import type { ComponentProps } from 'react'
import { Pause } from '../kit/Pause'
import type { Playhead } from '../kit/usePlayhead'
import { Board } from './Board'

type Props = ComponentProps<typeof Board> & {
  state: string
  head?: Playhead
  /** What blue and green stand for here. */
  colours: string
}

/** The circuit, what it is doing, and what its colours do not mean. */
export const Bench = ({ state, head, colours, ...board }: Props) => (
  <div className="g-panel pfc-bench">
    <p className={`pfc-state${board.now ? ` is-${board.now.tone}` : ''}`}>
      <span>{state}</span>
      {head ? <Pause head={head} /> : null}
    </p>
    <Board {...board} />
    <p className="pfc-note">
      <em className="hazard-tag">高压 · 碰到会致命</em>
      <span>{colours}。蓝的不是零线，绿的不是地线</span>
    </p>
  </div>
)
