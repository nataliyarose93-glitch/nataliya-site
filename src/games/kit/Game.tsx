import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'
import type { GameProps } from '../../levels/types'
import { useReducedMotion } from './hooks'
import { Laws, type Law } from './Laws'
import './kit.css'

export type Failure = { title: string; hint: string }

export type RoundProps = {
  /** Which step of the round this is. It survives a retry, so nobody repeats a finished step. */
  step: number
  nextStep: () => void
  /** `note` is a line about what this player just did, shown on the card. */
  win: (note?: string) => void
  fail: (failure: Failure) => void
  /** Counts a mistake that the round answers itself, without the card. */
  miss: () => void
  /** False once the round is won or lost. Stop the clock then. */
  live: boolean
  /** Failed attempts so far. Use it to go easier on somebody who is struggling. */
  misses: number
  /** Settings that survive a retry. Use it through `useKept`. */
  kept: Map<string, number>
}

export type Round = {
  id: string
  name: string
  /** One line, per step. */
  goals: string[]
  /** What each step is, in a word or two, so that the player sees what comes after this one. Then the rounds are counted too. */
  path?: string[]
  View: ComponentType<RoundProps>
  /** The moment of winning: what the player just managed, in the words of the game. Without it the next round begins at once. */
  won?: { title: string; text: string; terms?: string; laws?: Law[] }
}

type Props = {
  title: string
  rounds: Round[]
  onComplete: GameProps['onComplete']
}

type Overlay = { kind: 'fail'; failure: Failure } | { kind: 'win'; note?: string } | null

/** Counted over the whole game, so a replay starts clean. */
const starsFor = (misses: number) => (misses === 0 ? 3 : misses <= 2 ? 2 : 1)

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
export const Stage = ({ children, wide }: { children: ReactNode; wide?: boolean }) => (
  <div className={`g-stage${wide ? ' is-wide' : ''}`}>{children}</div>
)
export const Dock = ({ children }: { children: ReactNode }) => <div className="g-dock">{children}</div>

/**
 * Runs a list of rounds: goal, play, instant retry, and a win card. The page around it shows the
 * stars, the discoveries, the replay and the next level.
 */
export function Game({ title, rounds, onComplete }: Props) {
  const [index, setIndex] = useState(0)
  const [step, setStep] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [misses, setMisses] = useState(0)
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [kept, setKept] = useState(() => new Map<string, number>())
  const root = useRef<HTMLElement>(null)
  const refocus = useRef(false)
  /** A round ends once, even if it says so twice before React renders. */
  const settled = useRef(false)
  /**
   * A card can slide in under a finger that still holds a control. Letting go there clicks the
   * card's button in Chrome, so a card only listens to presses that began on it.
   */
  const pressed = useRef(false)
  const ifFresh = (e: MouseEvent, act: () => void) => {
    if (e.detail === 0 || pressed.current) act()
  }

  const round = rounds[index]
  const last = index === rounds.length - 1
  const counted = rounds.some((r) => r.path)
  const live = overlay === null

  const restart = () => {
    setAttempt((n) => n + 1)
    setOverlay(null)
    settled.current = false
    pressed.current = false
    refocus.current = true
  }
  const nextRound = () => {
    if (last) return
    setIndex(index + 1)
    setStep(0)
    setKept(new Map())
    restart()
  }
  const fail = useCallback((failure: Failure) => {
    if (settled.current) return
    settled.current = true
    setMisses((n) => n + 1)
    setOverlay({ kind: 'fail', failure })
  }, [])
  const miss = () => setMisses((n) => n + 1)
  const win = (note?: string) => {
    if (settled.current) return
    if (!round.won && !last) return nextRound()
    settled.current = true
    setOverlay({ kind: 'win', note })
    if (last) onComplete({ stars: starsFor(misses) })
  }

  const pressCard = () => {
    pressed.current = true
  }

  // Keyboard players go from the card's button back to the control without hunting for it.
  useLayoutEffect(() => {
    if (overlay) {
      // Take the focus at once: keys still held down would reach the page, where ↑ and ↓ change lessons.
      root.current?.querySelector<HTMLElement>('.g-card')?.focus({ preventScroll: true })
      const wait = window.setTimeout(() => {
        const button = root.current?.querySelector<HTMLElement>('[data-primary]')
        if (button) button.focus({ preventScroll: !counted })
        // After the last round the page's result bar appears below the game.
        else root.current?.nextElementSibling?.scrollIntoView({ block: 'nearest' })
      }, 300)
      return () => window.clearTimeout(wait)
    }
    if (refocus.current) {
      refocus.current = false
      root.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
    }
  }, [overlay, attempt, counted])

  // A new round begins with its goal in sight.
  useEffect(() => {
    if (counted && index > 0 && root.current && root.current.getBoundingClientRect().top < 0) root.current.scrollIntoView({ block: 'start' })
  }, [counted, index])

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

  return (
    <section ref={root} className="g" aria-label={`小游戏：${title}`} onKeyDown={keepArrows}>
      <header className="g-head">
        <ol className={`g-rounds${counted ? ' is-counted' : ''}`}>
          {rounds.map((r, i) => {
            const passed = i < index || (i === index && overlay?.kind === 'win')
            return (
              <li
                key={r.id}
                className={`g-round${passed ? ' is-passed' : i === index ? ' is-now' : ''}`}
                aria-current={i === index ? 'step' : undefined}
              >
                {counted && !passed ? null : <b aria-hidden="true">{passed ? '✓' : i + 1}</b>}
                {counted ? <strong>第 {i + 1} 轮</strong> : null}
                <span>{r.name}</span>
                {passed ? <span className="sr-only">（过了）</span> : null}
              </li>
            )
          })}
        </ol>
        <p className="g-goal" aria-live="polite">
          <span>{round.goals[step]}</span>
          {round.path ? (
            <span className="g-path" role="img" aria-label={`第 ${step + 1} 步，共 ${round.path.length} 步：${round.path.slice(step).join('，然后')}`}>
              {round.path.map((name, i) => (
                <span key={name} className={i < step ? 'is-on' : i === step ? 'is-now' : undefined}>{name}</span>
              ))}
            </span>
          ) : round.goals.length > 1 ? (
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
            // Counted from the step on screen, so two calls before a redraw move on by one.
            nextStep={() => setStep(step + 1)}
            win={win}
            fail={fail}
            miss={miss}
            live={live}
            misses={misses}
            kept={kept}
          />
        </div>

        {overlay?.kind === 'fail' ? (
          <div className="g-card is-fail" tabIndex={-1} onPointerDown={pressCard} role="group" aria-label="失败了">
            <h3>{overlay.failure.title}</h3>
            <p>{overlay.failure.hint}</p>
            <button type="button" className="g-btn" data-primary onClick={(e) => ifFresh(e, restart)}>
              再试一次
            </button>
          </div>
        ) : null}

        {overlay?.kind === 'win' && round.won ? (
          <div className={`g-card is-win${round.won.laws ? ' has-laws' : ''}`} tabIndex={-1} onPointerDown={pressCard} role="group" aria-label="这一轮过了">
            <Confetti />
            <svg className="g-badge" viewBox="0 0 72 72" aria-hidden="true">
              <circle cx="36" cy="36" r="34" />
              <path d="M21 37l11 11 20-23" />
            </svg>
            <h3>{round.won.title}</h3>
            <p>{round.won.text}</p>
            {overlay.note ? <p className="g-note">{overlay.note}</p> : null}
            {round.won.laws ? <Laws laws={round.won.laws} /> : null}
            {round.won.terms ? <p className="g-terms">{round.won.terms}</p> : null}
            {last ? null : (
              <button type="button" className="g-btn" data-primary onClick={(e) => ifFresh(e, nextRound)}>
                下一轮
              </button>
            )}
          </div>
        ) : null}
      </div>
    </section>
  )
}
