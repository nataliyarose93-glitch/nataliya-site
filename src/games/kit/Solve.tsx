import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Entry } from './Entry'
import { numberIn } from './numbers'
import { Dock } from './Game'
import { useWaveInSight } from './hooks'
import type { Judgement, Problem } from './problem'
import { useTrial } from './useTrial'
import './theory.css'

/** `ask` and `near` wait for the player with nothing moving. Then the picture runs, and keeps what it showed. */
export type SolvePhase = 'ask' | 'near' | 'run' | 'right' | 'wrong'

type Props<T> = {
  problem: Problem<T>
  live: boolean
  /** How long the picture runs before the answer is judged. */
  seconds?: number
  onMiss: () => void
  /** The button after a right answer. */
  done: string
  onDone: (task: T, values: Record<string, number>) => void
  /** The explanation behind this calculation, to open again at any time. Task, digits and help wait for the player. */
  explain?: (back: () => void) => ReactNode
  children: (task: T, values: Record<string, number>, phase: SolvePhase) => ReactNode
}

/** Work out a value, see what it does, and go on only when it is right. A miss brings new numbers and more help. */
export function Solve<T>({ problem, live, seconds = 2.4, onMiss, done, onDone, explain, children }: Props<T>) {
  const { tasks, asks } = problem
  const [start] = useState(() => Math.floor(Math.random() * tasks.length))
  const [turn, setTurn] = useState(0)
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [help, setHelp] = useState<Record<string, number>>({})
  const [phase, setPhase] = useState<SolvePhase>('ask')
  const [nears, setNears] = useState(0)
  const [judged, setJudged] = useState<Judgement>()
  const [open, setOpen] = useState(!problem.recall)
  const [reading, setReading] = useState(false)
  const dock = useRef<HTMLDivElement>(null)

  const task = tasks[(start + turn) % tasks.length]
  const values: Record<string, number> = {}
  for (const { id } of asks) {
    const value = numberIn(typed[id])
    if (value) values[id] = value
  }
  const complete = asks.every((a) => values[a.id])

  const trial = useTrial(live, seconds, () => {
    if (judged?.kind !== 'wrong') return setPhase('right')
    setPhase('wrong')
    setHelp({ ...help, [judged.ask]: (help[judged.ask] ?? 0) + 1 })
    onMiss()
  })
  const go = (e: FormEvent) => {
    e.preventDefault()
    if (!complete || trial.running) return
    const result = problem.judge(task, values)
    setJudged(result)
    if (result.kind === 'near') {
      setPhase('near')
      setNears(nears + 1)
      const field = dock.current?.querySelector('input')
      field?.focus({ preventScroll: true })
      return field?.select()
    }
    setPhase('run')
    trial.start()
  }
  const again = () => {
    setTurn(turn + 1)
    setTyped({})
    setJudged(undefined)
    setPhase('ask')
  }

  // Whatever the player pressed is gone after each of these, so hand the keyboard on.
  const settled = phase === 'right' || phase === 'wrong'
  const view = phase === 'near' ? 'ask' : phase
  useEffect(() => {
    dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
  }, [turn, view, reading])

  useWaveInSight(settled && !reading)

  // Two numbers need the room for each other.
  const hints = asks.flatMap((a) => a.help.slice(0, help[a.id] ?? 0).slice(asks.length > 1 ? -1 : -2).map((line) => line(task)))
  if (reading && explain) return explain(() => setReading(false))
  const reread = explain ? (
    <button type="button" className="t-recall" onClick={() => setReading(true)}>
      看讲解
    </button>
  ) : null
  return (
    <>
      {children(task, values, phase)}
      <Dock>
        <div ref={dock} className={`t-solve is-${phase}`}>
          {phase === 'run' ? (
            <p className="t-running" role="status" tabIndex={-1} data-main-control>
              <span>通电了，看波形</span>
              {asks.map((a) => (
                <b key={a.id}>
                  {a.label} {typed[a.id]} {a.unit}
                </b>
              ))}
            </p>
          ) : settled && judged && judged.kind !== 'near' ? (
            <div className={`t-result is-${judged.kind}`} role="status">
              <div>
                <h3>{judged.kind === 'wrong' ? judged.title : '算对了！'}</h3>
                <p>{judged.text}</p>
              </div>
              <div className="t-next">
                {reread}
                <button type="button" className="g-btn" data-main-control onClick={() => (judged.kind === 'right' ? onDone(task, values) : again())}>
                  {judged.kind === 'right' ? done : '换一组数，再算'}
                </button>
              </div>
            </div>
          ) : (
            <form className="s-dock" onSubmit={go}>
              <div className="t-ask">
                <p>{problem.question}</p>
                {problem.recall ? (
                  <button type="button" className="t-recall" aria-expanded={open} onClick={() => setOpen(!open)}>
                    {open ? '收起公式' : '看公式'}
                  </button>
                ) : null}
                {reread}
              </div>
              <dl className="s-brief">
                {problem.given(task).map((g) => (
                  <div key={g.what}>
                    <dt>{g.what}</dt>
                    <dd>
                      {g.from ? (
                        <>
                          <s>{g.from}</s> →{' '}
                        </>
                      ) : null}
                      <strong>{g.value}</strong>
                    </dd>
                  </div>
                ))}
              </dl>
              {open ? <div className="t-formula">{problem.formula}</div> : null}
              {phase === 'near' && judged ? (
                <p className="t-hint is-near" role="status">{judged.text}</p>
              ) : hints.length ? (
                <ul className="t-hint" aria-label="提示">
                  {hints.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              ) : null}
              <div className="t-answer">
                <Entry fields={asks} values={typed} onChange={setTyped} redo={nears} />
                <button type="submit" className="g-btn" disabled={!complete}>
                  {problem.button}
                </button>
              </div>
            </form>
          )}
        </div>
      </Dock>
    </>
  )
}
