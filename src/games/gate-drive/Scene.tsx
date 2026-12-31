import { useMemo, type ReactNode } from 'react'
import { useReducedMotion } from '../kit/hooks'
import { Panel } from '../kit/Panel'
import { Scope } from '../kit/Scope'
import { useBeats, type Beat } from '../kit/useBeats'
import { Circuit } from './Circuit'
import { breaksAt, GAP, gapOf, HEAT, LOWEST, PEAK, QUIET, troubleOf, type Result, type Watched } from './jobs'
import { lanesOf, phasesOf, piecesOf, sampleAt, screenAt, SHOWN, SPAN, volts, type Ghost, type Phase, type View } from './waves'

type Now = Phase | 'lifted' | 'bang' | 'forced' | 'burst' | 'burnt'
type Words = { state: string; flag: string; tone: 'on' | 'off' | 'guide' | 'heat'; art: string }
const WORDS: Record<Now, Words> = {
  upperOn: { state: '上管通着，电流往母线走', flag: '上通', tone: 'off', art: 'b' },
  upperOff: { state: '上管正在关断', flag: '关上', tone: 'off', art: 'b' },
  gap: { state: '两只都关，电流走二极管', flag: '空档', tone: 'guide', art: 'idle' },
  both: { state: '两只都通着，母线短路！', flag: '短路', tone: 'heat', art: 'short' },
  take: { state: '下管开始通，把电流接过来', flag: '接手', tone: 'on', art: 'a' },
  fall: { state: '中点猛掉，上管的栅极被顶起', flag: '掉', tone: 'on', art: 'a' },
  lifted: { state: '上管被顶开，母线短路！', flag: '顶开', tone: 'heat', art: 'short' },
  lowerOn: { state: '下管通了，电流都走下管', flag: '下通', tone: 'on', art: 'a' },
  lowerOff: { state: '下管正在关断', flag: '关下', tone: 'on', art: 'a' },
  rise: { state: '中点猛升，上管的栅极被拉低', flag: '升', tone: 'off', art: 'b' },
  bang: { state: '两只一起通，短路炸了！', flag: '炸了', tone: 'heat', art: 'short' },
  forced: { state: '上管被顶开，短路炸了！', flag: '炸了', tone: 'heat', art: 'short' },
  burst: { state: '栅极击穿，管子炸了！', flag: '炸了', tone: 'heat', art: 'short' },
  burnt: { state: '太热，管子烧坏了！', flag: '坏了', tone: 'heat', art: 'short' },
}
/** Seconds each part takes when the screen shows it whole, and the end of a broken leg. */
const SECONDS: Record<Phase, number> = {
  upperOn: 1.2, upperOff: 1.4, gap: 1.6, both: 1.6, take: 1.1, fall: 2.8, lowerOn: 2.4, lowerOff: 1.2, rise: 2.4,
}
/** Both ways in one go, for a run the player waits for. */
const BRIEFLY: Record<Phase, number> = {
  upperOn: 0.5, upperOff: 0.5, gap: 0.5, both: 1, take: 0.5, fall: 1.7, lowerOn: 0.7, lowerOff: 0.5, rise: 1.6,
}
const END = 1.7

type Props = {
  result: Result
  live: boolean
  view: View
  /** Shows the limits, and which of them count. */
  watched?: Watched
  ghost?: Ghost
  /** Without a start the screen keeps the waveforms of `ghost`. */
  powered?: boolean
  /** The player has committed. A leg that can't take it breaks before the end. */
  trial?: boolean
  /** The gate voltage is still to be guessed. */
  hidden?: boolean
}

/** One leg of a bridge with its gate, middle and current at the same moment. */
export function Scene({ result, live, view, watched, ghost, powered = true, trial, hidden }: Props) {
  const still = useReducedMotion()
  const { film, watts } = result
  const { setting } = film
  const trouble = watched && troubleOf(result, watched)
  const pieces = useMemo(() => piecesOf(film, view), [film, view])
  const breaks = trial && powered ? breaksAt(result, trouble) : undefined
  const until = screenAt(pieces, breaks)

  const beats: (Beat & { now: Now })[] = phasesOf(film, pieces).flatMap(({ phase, from, to }) => {
    const last = Math.min(to, until ?? Infinity)
    return last > from ? [{ from, to: last, seconds: Math.max(0.3, ((view === 'twice' ? BRIEFLY : SECONDS)[phase] * (last - from)) / (to - from)), now: phase }] : []
  })
  const climb = beats.reduce((sum, b) => sum + b.seconds, 0)
  const end = beats[beats.length - 1]
  const ends: Now | undefined = !trial || !powered ? undefined : until !== undefined ? (trouble === 'pierced' ? 'burst' : trouble === 'lifted' ? 'forced' : 'bang') : trouble === 'hot' ? 'burnt' : undefined
  if (ends) beats.push({ ...end, from: end.to, seconds: END, now: ends })
  const { head, now, charge } = useBeats(live && powered, beats, ends ? climb + (still ? 0.5 : -0.7) : 0.3)

  const at = sampleAt(film, pieces, Math.min(head.at, SPAN))
  const broken = now.now === 'bang' || now.now === 'forced' || now.now === 'burst' || now.now === 'burnt'
  // Both gates over the threshold at once is the short, whatever the phase is called.
  const short = at.gate.upper > setting.wake && at.gate.lower > setting.wake
  const words = WORDS[!broken && short && now.now !== 'both' ? 'lifted' : now.now]
  const state = view === 'near' && now.now === 'fall' ? (hidden ? '下管接通，中点猛掉' : '中点猛掉，下管的栅极停住了') : words.state

  const lanes = useMemo(() => {
    const limits = watched && { gate: watched === 'gate', volts: true }
    return powered || !ghost
      ? lanesOf(result, { view, limits, ghost, until: until === undefined ? undefined : breaks, hidden })
      : lanesOf(ghost.result, { view, limits: limits && { ...limits, gate: false } })
  }, [result, view, watched, ghost, powered, until, breaks, hidden])

  const bad = (yes: boolean) => (yes ? 'is-bad' : undefined)
  const gap = gapOf(result)
  const shorts = trouble === 'both' || trouble === 'lifted'
  const notes: Record<string, ReactNode> = {
    gate:
      watched === 'gap' ? (
        <><em className={bad(gap < GAP[0] || gap > GAP[1])}>{gap > 0 ? `空档 ${gap} ns` : '没有空档'}</em><b className="fy-most">本例 {GAP[0]}～{GAP[1]}</b></>
      ) : watched === 'gate' && powered ? (
        <><em className={bad(film.bump > setting.wake - QUIET + 0.05)}>顶到 {volts(film.bump)}</em><b className="fy-most">本例 {volts(LOWEST).replace(' V', '')}～{volts(setting.wake - QUIET)}</b></>
      ) : null,
    volts: (
      <>
        {powered && !shorts ? <>最高 <em className={bad(Math.round(film.peak) > PEAK)}>{film.peak.toFixed(0)} V</em></> : null}
        {watched ? <b className="fy-most is-volts">本例最多 {PEAK} V</b> : null}
      </>
    ),
    amps: watched ? (
      <>
        {!powered ? null : shorts ? <em className="is-bad">短路</em> : <>两只发热 <em className={bad(trouble === 'hot')}>{watts.toFixed(1)} W</em></>}
        <b className="fy-most">本例最多 {HEAT} W</b>
      </>
    ) : null,
  }
  const [shut, open] = film.waits[0]
  const [from, to] = [screenAt(pieces, Math.max(shut, pieces[0].t0)), screenAt(pieces, open)]

  return (
    <div className="g-stage fb-scene br-stage gd-stage">
      <Panel state={powered ? state : '开关没动，母线已带电'} tone={powered ? words.art : 'none'} playhead={powered ? head : undefined}>
        <Circuit
          now={powered ? at : undefined}
          wake={setting.wake}
          bus={setting.bus}
          ohms={setting.ohms}
          below={setting.below}
          shoves={!powered || (broken && now.now !== 'forced') ? undefined : now.now === 'fall' || now.now === 'forced' ? 'up' : now.now === 'rise' ? 'down' : undefined}
          short={powered && short}
          bang={broken}
          charge={charge}
          mood={!powered ? 'sleepy' : broken || trouble || Math.round(film.peak) > PEAK ? 'worried' : 'happy'}
        />
      </Panel>
      <Scope
        span={SPAN}
        lanes={lanes.map((l) => ({ ...l, note: notes[l.id] }))}
        columns={powered && !hidden && from !== undefined && to !== undefined && to > from ? [{ from, to }] : []}
        playhead={powered ? head : undefined}
        flag={{ text: words.flag, tone: words.tone }}
        dot={hidden ? { lane: 'volts', value: at.volts.lower } : { lane: 'gate', value: now.now === 'rise' ? at.gate.upper : at.gate.lower }}
        lit={now}
        summary={powered ? state : `${ghost?.name}的波形`}
        foot={!powered ? `这是${ghost?.name}的波形，新的要启动才看得到` : `${SHOWN[view]}${ghost ? ` · 虚线：${ghost.name}` : ''}`}
        faded={!powered}
      />
    </div>
  )
}
