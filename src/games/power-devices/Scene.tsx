import { useMemo, type ReactNode } from 'react'
import { Panel } from '../kit/Panel'
import { useReducedMotion } from '../kit/hooks'
import { Scope } from '../kit/Scope'
import { useBeats, type Beat } from '../kit/useBeats'
import { Circuit } from './Circuit'
import { DEVICES, LARGEST, MOST_HEAT, SHARE, tooHot, type Period } from './physics'
import { beatsOf, crossing, lanesOf, momentAt, PHASES, SPAN, topVolts, type Ghost, type Phase } from './waves'

type Now = Phase | 'bang' | 'burnt'
const WORDS: Record<Now, { state: string; flag: string; tone: 'on' | 'off' | 'heat'; art: string }> = {
  off: { state: '断着：扛住电压，没有电流', flag: '断', tone: 'off', art: 'b' },
  closing: { state: '正在接通：电压和电流都在', flag: '接通', tone: 'heat', art: 'heat' },
  on: { state: '通着：电流流过电阻', flag: '通', tone: 'on', art: 'a' },
  opening: { state: '正在断开：电压和电流都在', flag: '断开', tone: 'heat', art: 'heat' },
  bang: { state: '电压太高，管子击穿了！', flag: '炸了', tone: 'heat', art: 'short' },
  burnt: { state: '太热，管子烧坏了！', flag: '坏了', tone: 'heat', art: 'short' },
}
/** Seconds each part takes to play, and the end of a broken switch. */
const SECONDS = [0.5, 3, 2.2, 3, 1.5]
const END = 1.7

type Props = {
  period: Period
  live: boolean
  limits?: boolean
  ghost?: Ghost
  /** Without power the screen keeps the waveforms of `ghost`. */
  powered?: boolean
  /** The player has committed. A switch that can't take it breaks before the end. */
  trial?: boolean
  /** The heat is still to be guessed. */
  hidden?: boolean
  /** Scale for the bus above 800 V. */
  high?: boolean
}

/** The boost stage and what its switch goes through, at the same moment. */
export function Scene({ period, live, limits, ghost, powered = true, trial, hidden, high }: Props) {
  const still = useReducedMotion()
  const { setting, heat, peak } = period
  const { rated } = DEVICES[setting.kind]
  const pierced = trial && powered ? crossing(period, rated) : undefined
  const hot = tooHot(heat.total)
  const until = pierced

  const beats: (Beat & { now: Now })[] = beatsOf(period).flatMap(({ phase, from, to }, i) => {
    const last = Math.min(to, until ?? Infinity)
    return last > from ? [{ from, to: last, seconds: (SECONDS[i] * (last - from)) / (to - from), now: phase }] : []
  })
  const climb = beats.reduce((sum, b) => sum + b.seconds, 0)
  const end = beats[beats.length - 1]
  const ends: Now | undefined = !trial ? undefined : pierced ? 'bang' : hot && peak <= SHARE * rated ? 'burnt' : undefined
  if (ends) beats.push({ ...end, from: end.to, seconds: END, now: ends })
  const { head, now, charge } = useBeats(live && powered, beats, ends ? climb + (still ? 0.5 : -0.7) : 0.3)

  const words = WORDS[now.now]
  const broken = now.now === 'bang' || now.now === 'burnt'
  const at = momentAt(period, Math.min(head.at, SPAN))
  // The diode only gets current once the switch has reached the bus. What charges its own capacitance on the
  // way, and the ringing afterwards, is in the waveform and not in the drawing.
  const blocks = now.now === 'on' || (now.now === 'closing' && at.volts < 0.8 * setting.bus) || (now.now === 'opening' && at.volts < setting.bus)
  const over = { volts: !!limits && peak > SHARE * rated, heat: !!limits && hot }
  const shown = powered || !ghost ? period : ghost.period

  const lanes = useMemo(
    () => lanesOf(shown, { limits, ghost: powered ? ghost : undefined, until, hidden, high }),
    [shown, limits, ghost, powered, until, hidden, high],
  )
  const bad = (yes: boolean) => (yes ? 'is-bad' : undefined)
  const notes: Record<string, ReactNode> = {
    switch: limits ? (
      <>
        {powered ? <>最高 <em className={bad(over.volts)}>{peak.toFixed(0)} V</em></> : null}
        <b className="fy-most is-volts">本例最多 {(SHARE * DEVICES[shown.setting.kind].rated).toFixed(0)} V</b>
      </>
    ) : null,
    heat: hidden ? null : (
      <>
        {powered ? <em className={bad(over.heat)}>{heat.total.toFixed(1)} W</em> : null}
        {limits ? <b className="fy-most">本例最多 {MOST_HEAT} W</b> : null}
      </>
    ),
  }

  return (
    <div className="g-stage fb-scene br-stage pd-stage">
      <Panel state={powered ? words.state : '开关没动，母线已带电'} tone={powered ? words.art : 'none'} playhead={powered ? head : undefined}>
        <Circuit
          phase={!powered || now.now === 'bang' || now.now === 'burnt' ? undefined : now.now}
          coilAmps={at.coil}
          amps={blocks ? at.coil : now.now === 'off' ? 0 : at.amps}
          volts={at.volts}
          loadAmps={setting.watts / setting.bus}
          from={setting.from}
          bus={setting.bus}
          chip={Math.sqrt(Math.min(1.1, (LARGEST / setting.ohm) * DEVICES[setting.kind].area))}
          glow={powered ? Math.max(0.15 * Math.min(1, heat.total / MOST_HEAT), Math.min(1, (at.volts * at.amps) / 2500)) : 0}
          end={now.now === 'bang' || now.now === 'burnt' ? now.now : undefined}
          charge={charge}
          mood={!powered ? 'sleepy' : broken || over.volts || over.heat ? 'worried' : 'happy'}
        />
      </Panel>
      <Scope
        span={SPAN}
        lanes={lanes.map((l) => ({ ...l, note: notes[l.id] }))}
        columns={PHASES.filter((p) => p.phase === 'closing' || p.phase === 'opening')}
        playhead={powered ? head : undefined}
        flag={{ text: words.flag, tone: words.tone }}
        dot={hidden ? { lane: 'switch', value: (at.amps / 26) * topVolts(high) } : { lane: 'heat', value: at.heat }}
        lit={now}
        summary={powered ? words.state : `${ghost?.name}的波形`}
        foot={!powered ? `这是${ghost?.name}的波形，新的要启动才看得到` : `灰底两段放大了几十倍看${ghost ? ` · 虚线：${ghost.name}` : ''}`}
        faded={!powered}
      />
    </div>
  )
}
