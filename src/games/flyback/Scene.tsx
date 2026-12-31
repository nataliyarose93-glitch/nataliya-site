import { useMemo, type ReactNode } from 'react'
import { Bench } from '../kit/Bench'
import { useReducedMotion } from '../kit/hooks'
import { Scope } from '../kit/Scope'
import { useBeats, type Beat } from '../kit/useBeats'
import { Circuit } from './Circuit'
import { ampsAt, MOST_AMPS, MOST_VOLTS, PRIMARY_TURNS, type Film, type State, type Stretch } from './physics'
import { lanesOf, linesOf, TINY, type Band, type Ghost } from './waves'

const WORDS: Record<State | 'burst', { state: string; flag: string; tone: 'on' | 'off' | 'guide' | 'heat'; art: string }> = {
  store: { state: '开关通：左边存进磁芯', flag: '存', tone: 'on', art: 'a' },
  release: { state: '开关断：从右边放出去', flag: '放', tone: 'off', art: 'b' },
  empty: { state: '磁芯空了，等下一次', flag: '空', tone: 'guide', art: 'idle' },
  burst: { state: '磁芯存满，开关管炸了！', flag: '炸了', tone: 'heat', art: 'short' },
}
/** Seconds the bang stays on screen. */
const BANG = 1.7

type Moment = Beat & { part: Stretch; now: State | 'burst' }

type Props = {
  film: Film
  live: boolean
  span: number
  /** Seconds the whole span takes to play. */
  seconds: number
  name: string
  ceiling: number
  band?: Band
  limits?: boolean
  ghost?: Ghost
  /** Without power the screen keeps the waveforms of `ghost`. */
  powered?: boolean
  /** The player has committed. A bang is played from just before it happens. */
  trial?: boolean
  /** Shows only what comes before. */
  until?: number
  foot?: string
}

/** The flyback and its waveforms at the same moment. */
export function Scene({ film, live, span, seconds, name, ceiling, band, limits, ghost, powered = true, trial, until, foot }: Props) {
  const still = useReducedMotion()
  const beats: Moment[] = film.parts
    .filter((p) => until === undefined || p.from < until - TINY)
    .map((part) => ({ from: part.from, to: part.to, seconds: ((part.to - part.from) / span) * seconds, part, now: part.state }))
  const end = beats[beats.length - 1]
  const climb = beats.reduce((sum, b) => sum + b.seconds, 0)
  if (film.bursts) beats.push({ ...end, from: end.to, seconds: BANG, now: 'burst' })
  const { head, now, charge } = useBeats(live && powered, beats, film.bursts && trial ? climb + (still ? 0.5 : -0.7) : 0.4)

  const words = WORDS[now.now]
  const burst = now.now === 'burst'
  const amps = ampsAt(head.at, now.part)
  const peak = Math.max(...beats.map((b) => b.part.amps[1]))
  const stress = film.bus + film.reflected + (film.spike?.volts ?? 0)
  const wrong = !!film.volts && !!band && (film.volts < band.from || film.volts > band.to)
  const over = { amps: !!limits && peak > MOST_AMPS, volts: !!limits && !film.bursts && stress > MOST_VOLTS }

  const lanes = useMemo(
    () =>
      powered || !ghost
        ? lanesOf(linesOf(film, until), { span, ceiling, limits, band, ghost, bursts: film.bursts })
        : lanesOf(linesOf(ghost.film), { span, ceiling, limits, band }),
    [film, until, span, ceiling, limits, band, ghost, powered],
  )
  const bad = (yes: boolean) => (yes ? 'is-bad' : undefined)
  const notes: Record<string, ReactNode> = !powered ? {} : {
    core: film.bursts ? <em className="is-bad">存满了</em> : (
      <>左 <em className={bad(over.amps)}>{peak.toFixed(2)} A</em> → 右 {((peak * PRIMARY_TURNS) / film.turns).toFixed(1)} A</>
    ),
    switch: film.bursts || until ? null : <>{film.spike ? '连尖峰 ' : ''}<em className={bad(over.volts)}>{stress.toFixed(0)} V</em></>,
    output: film.volts && !until ? <em className={bad(wrong)}>{film.volts.toFixed(1)} V</em> : null,
  }

  return (
    <div className="g-stage fb-scene br-stage">
      <Bench state={powered ? words.state : '还没通电'} tone={powered ? words.art : 'none'} playhead={powered ? head : undefined}>
        <Circuit
          state={!powered ? undefined : burst ? 'store' : now.part.state}
          burst={burst}
          amps={powered ? amps : 0}
          loadAmps={film.loadAmps}
          volts={film.volts ?? 0}
          bus={film.bus}
          turns={film.turns}
          charge={charge}
          mood={!powered ? 'sleepy' : burst || wrong || over.amps || over.volts ? 'worried' : 'happy'}
          name={name}
        />
      </Bench>
      <Scope
        span={span}
        lanes={lanes.map((l) => ({ ...l, note: notes[l.id] }))}
        columns={(powered || !ghost ? beats.map((b) => b.part) : ghost.film.parts).filter((p) => p.state === 'store')}
        playhead={powered ? head : undefined}
        flag={{ text: words.flag, tone: words.tone }}
        dot={{ lane: 'core', value: amps }}
        lit={now}
        summary={powered ? words.state : `${ghost?.name}的波形`}
        foot={!powered ? `这是${ghost?.name}的波形，新的要通电才看得到` : foot ?? (ghost ? `慢放 · 虚线是${ghost.name} · 按住波形可停住` : '慢放 · 按住波形，停在那一刻')}
        faded={!powered}
      />
    </div>
  )
}
