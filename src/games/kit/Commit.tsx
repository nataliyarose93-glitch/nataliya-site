import type { KeyboardEvent, ReactNode } from 'react'
import { Dock, type Failure, type RoundProps } from './Game'
import { useHandOn } from './useHandOn'
import { useTrial } from './useTrial'
import './bench.css'

type Props = {
  round: RoundProps
  button: string
  /** How long the result is shown before it is judged. */
  seconds: number
  /** What is wrong with the setting, if anything. */
  judge: () => Failure | undefined
  /** A win on the last step ends the round. */
  last: boolean
  note?: string
  scene: (running: boolean) => ReactNode
  /** Something to answer before the controls appear, `null` once it is answered. */
  guess?: ReactNode
  children: (locked: boolean) => ReactNode
}

/** The player sets something, commits, sees what it does, and only then is told. */
export function Commit({ round: { win, fail, nextStep, live }, button, seconds, judge, last, note, scene, guess, children }: Props) {
  const trial = useTrial(live, seconds, () => {
    const failure = judge()
    if (failure) return fail(failure)
    if (last) return win(note)
    nextStep()
  })
  const locked = trial.running
  const dock = useHandOn(guess === undefined ? 0 : guess ? -1 : 1)
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement && !locked) trial.start()
  }
  return (
    <>
      {scene(locked || !live)}
      <Dock>
        <div ref={dock} className="br-dock" onKeyDown={onKeyDown}>
          {guess || (
            <>
              {children(locked)}
              <button type="button" className="g-btn" disabled={locked} onClick={trial.start}>{button}</button>
            </>
          )}
        </div>
      </Dock>
    </>
  )
}
