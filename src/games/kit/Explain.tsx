import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Dock } from './Game'
import { useWaveInSight } from './hooks'
import { Terms, type Term } from './Terms'

export type ExplainStep = {
  /** Two or three short sentences. */
  text: ReactNode
  /** Units and conditions, small. */
  fine?: ReactNode
  /** Symbols this step adds to the formula. They stay for the later steps. */
  adds?: string[]
}

type Props = {
  steps: ExplainStep[]
  /** Its values are those of the picture at that step. */
  formula: (step: number) => Term[]
  /** The button after the last step. */
  done: string
  onDone: () => void
  /** Opened again from the calculation. The player can go back to it from every step. */
  again?: boolean
  /** The picture of the round, with the symbols of this step on it. `known` are all symbols so far. */
  children: (step: number, tag: { known: (symbol: string) => boolean; now: (symbol: string) => boolean }) => ReactNode
}

/** Why it happened: a formula that fills up step by step, on the waveform the player just made. */
export function Explain({ steps, formula, done, onDone, again, children }: Props) {
  const [at, setAt] = useState(0)
  const button = useRef<HTMLButtonElement>(null)
  // The button the player pressed to get here is gone.
  useEffect(() => button.current?.focus({ preventScroll: true }), [])

  useWaveInSight(at + 1)

  const step = steps[at]
  const known = steps.slice(0, at + 1).flatMap((s) => s.adds ?? [])
  const now = step.adds ?? []
  const last = at === steps.length - 1
  return (
    <>
      {children(at, { known: (s) => known.includes(s), now: (s) => now.includes(s) })}
      <Dock>
        <div className="s-dock t-explain">
          <Terms terms={formula(at)} known={known} now={now} />
          <div key={at} className="t-text" aria-live="polite">
            <p>{step.text}</p>
            {step.fine ? <small>{step.fine}</small> : null}
          </div>
          <div className={`t-steps${again ? ' is-again' : ''}`}>
            <button type="button" className="t-back" disabled={at === 0} onClick={() => setAt(at - 1)}>
              上一步
            </button>
            {again && !last ? (
              <button type="button" className="t-back" onClick={onDone}>
                回去算
              </button>
            ) : null}
            <span role="img" aria-label={`讲解第 ${at + 1} 步，共 ${steps.length} 步`}>
              {at + 1} / {steps.length}
            </span>
            <button ref={button} type="button" className="g-btn" data-main-control onClick={() => (last ? onDone() : setAt(at + 1))}>
              {!last ? '下一步' : again ? '回去算' : done}
            </button>
          </div>
        </div>
      </Dock>
    </>
  )
}
