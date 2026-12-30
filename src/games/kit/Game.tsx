import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import type { GameProps, Stars as StarCount } from '../../levels/types'
import { useReducedMotion } from './hooks'
import './kit.css'

export type Failure = { title: string; hint: string }

export type RoundProps = {
  /** Which step of the round this is. It survives a retry, so nobody repeats a finished step. */
  step: number
  nextStep: () => void
  /** `note` is a line about what this player just did, shown on the discovery card. */
  win: (note?: string) => void
  fail: (failure: Failure) => void
  /** False once the round is won or lost. Stop the clock then. */
  live: boolean
}

export type Round = {
  id: string
  name: string
  /** One line, per step. */
  goals: string[]
  View: ComponentType<RoundProps>
  /** Names the principle after the player has used it. */
  discovery: { title: string; text: string; formula?: string; terms?: string }
}

type Props = {
  /** Storage key for the best stars. Keep it stable. */
  id: string
  title: string
  /** Course part, for its colour. */
  part: 'basics' | 'topology'
  rounds: Round[]
  onComplete: GameProps['onComplete']
}

type Overlay = { kind: 'fail'; failure: Failure } | { kind: 'win'; stars: number; note?: string } | { kind: 'done' } | null

const starsFor = (misses: number) => (misses === 0 ? 3 : misses <= 2 ? 2 : 1)
/** 1 to 3 for the whole game. */
const overall = (best: number[]) =>
  Math.max(1, Math.round(best.reduce((a, b) => a + b, 0) / best.length)) as StarCount

const keyOf = (id: string) => `nataliya:game:${id}`
function load(id: string, count: number): number[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(keyOf(id)) ?? '[]')
    if (Array.isArray(saved))
      return Array.from({ length: count }, (_, i) => ([1, 2, 3].includes(saved[i]) ? saved[i] : 0))
  } catch {
    // A broken or blocked store only means starting without stars.
  }
  return Array.from({ length: count }, () => 0)
}

export function Stars({ count, big }: { count: number; big?: boolean }) {
  return (
    <span className={`g-stars${big ? ' is-big' : ''}`} role="img" aria-label={`${count} 颗星`}>
      {[1, 2, 3].map((n) => (
        <svg key={n} viewBox="0 0 24 24" className={n <= count ? 'is-on' : ''} style={{ '--n': n } as CSSProperties}>
          <path d="M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7L12 17.7l-6.3 3.4 1.3-7L1.8 9.2l7.1-.9z" />
        </svg>
      ))}
    </span>
  )
}

function Confetti() {
  if (useReducedMotion()) return null
  return (
    <div className="g-confetti" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => (
        <i key={i} style={{ '--n': i, '--x': (i * 37) % 100, '--turn': (i * 71) % 360 } as CSSProperties} />
      ))}
    </div>
  )
}

/** The two halves of a round: what happens, and what the player holds. */
export const Stage = ({ children }: { children: ReactNode }) => <div className="g-stage">{children}</div>
export const Dock = ({ children }: { children: ReactNode }) => <div className="g-dock">{children}</div>

/** Runs a list of rounds: goal, play, instant retry, stars, discovery card, final result. */
export function Game({ id, title, part, rounds, onComplete }: Props) {
  const [best, setBest] = useState(() => load(id, rounds.length))
  const [index, setIndex] = useState(0)
  const [step, setStep] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [misses, setMisses] = useState(0)
  const [overlay, setOverlay] = useState<Overlay>(null)
  const root = useRef<HTMLElement>(null)
  const refocus = useRef(false)
  /** A round ends once, even if its clock ticks again before React renders. */
  const settled = useRef(false)

  const round = rounds[index]
  const live = overlay === null

  const open = (i: number) => {
    setIndex(i)
    setStep(0)
    setMisses(0)
    setAttempt((n) => n + 1)
    setOverlay(null)
    settled.current = false
    refocus.current = true
  }
  const retry = () => {
    setAttempt((n) => n + 1)
    setOverlay(null)
    settled.current = false
    refocus.current = true
  }
  const fail = useCallback((failure: Failure) => {
    if (settled.current) return
    settled.current = true
    setMisses((n) => n + 1)
    setOverlay({ kind: 'fail', failure })
  }, [])
  const win = (note?: string) => {
    if (settled.current) return
    settled.current = true
    const stars = starsFor(misses)
    const next = best.map((b, i) => (i === index ? Math.max(b, stars) : b))
    setBest(next)
    try {
      localStorage.setItem(keyOf(id), JSON.stringify(next))
    } catch {
      // The stars still count for this visit.
    }
    setOverlay({ kind: 'win', stars, note })
    if (next.every(Boolean)) onComplete({ stars: overall(next) })
  }

  // Keyboard players go from the card's button back to the control without hunting for it.
  useLayoutEffect(() => {
    if (overlay) {
      const wait = window.setTimeout(
        () => root.current?.querySelector<HTMLElement>('[data-primary]')?.focus({ preventScroll: true }),
        300,
      )
      return () => window.clearTimeout(wait)
    }
    if (refocus.current) {
      refocus.current = false
      root.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
    }
  }, [overlay, attempt])

  // From anywhere on the page, ← and → pick up the control, so nobody has to tab through the menus.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      const at = document.activeElement
      if (at && at !== document.body && !at.matches('[data-page-title]')) return
      const target = root.current?.querySelector<HTMLElement>('[data-primary], [data-main-control]')
      if (!target) return
      e.preventDefault()
      target.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // The site uses ↑ and ↓ to change lessons.
  const keepArrows = (e: KeyboardEvent) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.stopPropagation()
  }

  const last = index === rounds.length - 1
  const allWon = best.every(Boolean)

  return (
    <section ref={root} className="g" data-part={part} aria-label={`小游戏：${title}`} onKeyDown={keepArrows}>
      <header className="g-head">
        <ol className="g-rounds">
          {rounds.map((r, i) => {
            const open_ = i === 0 || best[i - 1] > 0
            return (
              <li key={r.id}>
                <button
                  type="button"
                  className={`g-round${i === index ? ' is-now' : ''}`}
                  aria-current={i === index ? 'step' : undefined}
                  aria-label={`第 ${i + 1} 回合：${r.name}${open_ ? '' : '（还没解锁）'}`}
                  disabled={!open_}
                  onClick={() => open(i)}
                >
                  <b>{i + 1}</b>
                  <span>{r.name}</span>
                  <Stars count={best[i]} />
                </button>
              </li>
            )
          })}
        </ol>
        <p className="g-goal" aria-live="polite">
          <span>{overlay?.kind === 'done' ? '全部过关' : round.goals[step]}</span>
          {round.goals.length > 1 && overlay?.kind !== 'done' ? (
            <span className="g-steps" role="img" aria-label={`第 ${step + 1} 步，共 ${round.goals.length} 步`}>
              {round.goals.map((g, i) => (
                <i key={g} className={i < step || (i === step && overlay?.kind === 'win') ? 'is-on' : i === step ? 'is-now' : ''} />
              ))}
            </span>
          ) : null}
        </p>
      </header>

      <div className={`g-body${overlay ? ` is-${overlay.kind}` : ''}`}>
        <div className="g-view" inert={!live}>
          <round.View
            key={`${round.id}-${attempt}`}
            step={step}
            nextStep={() => setStep((s) => s + 1)}
            win={win}
            fail={fail}
            live={live}
          />
        </div>

        {overlay?.kind === 'fail' ? (
          <div className="g-card is-fail" role="group" aria-label="失败了">
            <h3>{overlay.failure.title}</h3>
            <p>{overlay.failure.hint}</p>
            <button type="button" className="g-btn" data-primary onClick={retry}>
              再试一次
            </button>
          </div>
        ) : null}

        {overlay?.kind === 'win' ? (
          <div className="g-card is-win" role="group" aria-label="过关">
            <Confetti />
            <Stars count={overlay.stars} big />
            <small className="g-kicker">你刚才发现了</small>
            <h3>{round.discovery.title}</h3>
            <p>{round.discovery.text}</p>
            {round.discovery.formula ? <p className="g-formula">{round.discovery.formula}</p> : null}
            {overlay.note ? <p className="g-note">{overlay.note}</p> : null}
            {round.discovery.terms ? <p className="g-terms">{round.discovery.terms}</p> : null}
            <div className="g-actions">
              <button type="button" className="g-btn" data-primary onClick={() => (last ? setOverlay({ kind: 'done' }) : open(index + 1))}>
                {last ? '看成绩' : '下一回合'}
              </button>
              {overlay.stars < 3 ? (
                <button type="button" className="g-btn is-quiet" onClick={() => open(index)}>
                  再来拿 3 星
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {overlay?.kind === 'done' && allWon ? (
          <div className="g-card is-win is-done" role="group" aria-label="通关">
            <Confetti />
            <Stars count={overall(best)} big />
            <h3>通关！{title}</h3>
            <ul>
              {rounds.map((r, i) => (
                <li key={r.id}>
                  <span>{r.discovery.title}</span>
                  <Stars count={best[i]} />
                </li>
              ))}
            </ul>
            <button type="button" className="g-btn" data-primary onClick={() => open(0)}>
              再玩一次
            </button>
          </div>
        ) : null}
      </div>
    </section>
  )
}
