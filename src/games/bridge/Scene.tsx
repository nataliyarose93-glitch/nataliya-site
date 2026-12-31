import { useMemo, type ReactNode } from 'react'
import { FullBridge, type SwitchState } from '../full-bridge/FullBridge'
import { useReducedMotion } from '../kit/hooks'
import { Scope, type Lane } from '../kit/Scope'
import {
  gap, HIGH, loadAmps, LOW, MARGIN, openings, outputVolts, pulse, ratio, shorts, SPAN, spareAt, stretches, troubleOf, type Setting,
} from './physics'
import { pairsAt, useSlowGaps } from './useSlowGaps'

export const nano = (s: number) => (s * 1e9).toFixed(0)

/** Top of the last lane. Only hopeless settings run off it. */
const CEILING = 72

export type Ghost = Setting & { name: string }

type Props = {
  setting: Setting
  live: boolean
  load: 'lamp' | 'mast'
  /** Shows the limits on the drawing and says when one is broken. */
  limits?: boolean
  ghost?: Ghost
  /** Without power the screen keeps the waveforms of `ghost`. */
  powered?: boolean
  /** The player has committed. A short is played from just before it happens. */
  trial?: boolean
  /** Shows only the first push. */
  half?: boolean
}

const STATES = {
  a: '左上、右下通：从左往右推',
  b: '右上、左下通：从右往左推',
  idle: '空档：四只都断开，没人推',
  short: '上下同时通：母线短路！',
}
const FLAGS = { a: '正推', b: '反推', idle: '空档', short: '短路' }

/** The bridge and its waveforms at the same moment. */
export function Scene({ setting: s, live, load, limits, ghost, powered = true, trial, half }: Props) {
  const still = useReducedMotion()
  const until = half ? 1 / s.f / 2 - s.dead : SPAN
  const { head, now, charge } = useSlowGaps(live && powered, s, until, trial ? (still ? 0.5 : -0.7) : undefined)
  const { at } = head
  const pairs = pairsAt(at, now, s)
  const all = (state: SwitchState) => ({ s1: state, s2: state, s3: state, s4: state })
  const short = now.push === 'short'
  const push = !powered || short ? 'idle' : (now.push as 'a' | 'b' | 'idle')
  const trouble = limits ? troubleOf(s) : undefined
  const volts = shorts(s) ? undefined : outputVolts(s)
  const state = powered ? STATES[now.push] : '管子没动，母线已带电'

  const shown = powered || !ghost ? s : ghost
  const behind = powered ? ghost : undefined
  const { lanes, columns } = useMemo(
    () => waves(shown, until, limits, behind),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- compared by value
    [shown.bus, shown.f, shown.slow, shown.dead, shown.turns, until, limits, behind && outputVolts(behind), behind?.name],
  )
  const open = Math.max(0, gap(s))
  const notes: Record<string, ReactNode> =
    !powered || half ? {}
    : {
        switch: (
          <em className={trouble === 'short' || trouble === 'thin' ? 'is-bad' : undefined}>
            {shorts(s) ? `上下重叠 ${nano(-gap(s))} ns` : s.slow ? `都断开 ${nano(open)} ns` : `空档 ${nano(open)} ns`}
          </em>
        ),
        primary: `±${s.bus} V`,
        output: volts === undefined ? null : (
          <>平均 <em className={trouble && trouble !== 'thin' ? 'is-bad' : undefined}>{volts.toFixed(1)} V</em></>
        ),
      }
  const tone = push === 'a' ? 'on' : push === 'b' ? 'off' : short ? 'heat' : 'guide'

  return (
    <div className="g-stage fb-scene br-stage">
      <div className="g-panel br-bench">
        <p className={`br-state is-${powered ? now.push : 'none'}`}>
          <span>{state}</span>
          {powered ? (
            <button type="button" className="s-pause" aria-label={head.paused ? '继续放' : '停住'} onClick={head.toggle}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={head.paused ? 'M7 4l13 8 -13 8z' : 'M6 4h4v16H6zM14 4h4v16h-4z'} />
              </svg>
            </button>
          ) : null}
        </p>
        <FullBridge
          switches={powered ? { s1: pairs.a, s4: pairs.a, s2: pairs.b, s3: pairs.b } : all('off')}
          push={push}
          primary={push === 'a' ? { left: 'upper', right: 'lower' } : push === 'b' ? { left: 'lower', right: 'upper' } : undefined}
          secondary={!powered ? [] : push === 'a' ? ['upper'] : push === 'b' ? ['lower'] : ['upper', 'lower']}
          amps={{ primary: loadAmps(s) / ratio(s), load: loadAmps(s), spare: short ? 0 : spareAt(at, { ...now, push }, s) }}
          short={powered && short ? ['left', 'right'] : []}
          charge={charge}
          bus={s.bus}
          turns={ratio(s)}
          volts={powered ? volts : undefined}
          mood={!powered ? 'sleepy' : trouble ? 'worried' : 'happy'}
          load={load}
          numbered
          label={`全桥电路，母线 ${s.bus} 伏。${state}`}
        />
        <small className="br-colours">颜色只表示电流走哪条路，不是电线的颜色</small>
      </div>
      <Scope
        span={SPAN}
        lanes={lanes.map((l) => ({ ...l, note: notes[l.id] }))}
        columns={columns}
        playhead={powered ? head : undefined}
        flag={{ text: FLAGS[now.push], tone }}
        lit={now}
        summary={powered ? state : `${ghost?.name}的波形`}
        foot={powered ? '慢放，空档放得更慢 · 按住波形，停在那一刻' : `这是${ghost?.name}的波形，新的要启动才看得到`}
        faded={!powered}
      />
    </div>
  )
}

type Point = [number, number]

function waves(s: Setting, until: number, limits?: boolean, ghost?: Ghost): { lanes: Lane[]; columns: { from: number; to: number }[] } {
  const parts = stretches(s, until)
  const short = shorts(s)
  const pushes = parts.filter((p) => p.push !== 'idle')
  const gaps = parts.filter((p) => p.push === 'idle')
  const half = 1 / s.f / 2
  const end = short ? half : until
  const tails = openings(s, until)

  /** Commands and tails of one pair, in its row. */
  const blocks = (pair: 'a' | 'b', low: number, high: number): Point[][] => {
    if (short && pair === 'b') return [[[half, low], [half, high], [SPAN, high]]]
    return pushes.filter((p) => p.push === pair).map((p) => {
      const tail = tails.find((o) => o.push === pair && o.from > p.from)
      return tail ? [[p.from, low], [p.from, high], [tail.from, high], [tail.to, low]] : [[p.from, low], [p.from, high], [p.to, high]]
    })
  }
  const steps = (pair: 'a' | 'b', v: number): Point[][] =>
    pushes.filter((p) => p.push === pair).map((p) => [[p.from, 0], [p.from, v], [p.to, v], ...(p.to < SPAN - 1e-12 ? [[p.to, 0] as Point] : [])])
  const zero: Point[][] = [[[0, 0], [end, 0]]]
  const mean = short ? undefined : outputVolts(s)
  const old = ghost && (mean === undefined || Math.abs(outputVolts(ghost) - mean) > 0.05) ? outputVolts(ghost) : undefined

  const lanes: Lane[] = [
    {
      id: 'switch',
      no: 1,
      title: '两对管子轮流通',
      share: 1.1,
      y: [0, 2.2],
      traces: [
        { tone: 'on', lines: blocks('a', 1.25, 2.2), fill: 1.25 },
        { tone: 'off', lines: blocks('b', 0, 0.95), fill: 0 },
      ],
      draw: (px, py) =>
        short ? (
          <rect className="br-clash" x={px(half)} width={Math.max(4, px(half - gap(s)) - px(half))} y={py(2.2)} height={py(0) - py(2.2)} />
        ) : null,
    },
    {
      id: 'primary',
      no: 2,
      title: '变压器两端的电压',
      share: 1.2,
      y: [-450, 450],
      traces: [
        { tone: 'guide', lines: zero },
        { tone: 'on', lines: steps('a', s.bus), fill: 0 },
        { tone: 'off', lines: steps('b', -s.bus), fill: 0 },
      ],
    },
    {
      id: 'output',
      no: 3,
      title: '整流以后，再抹平',
      share: 1.8,
      y: [0, CEILING],
      bands: limits ? [{ from: LOW, to: HIGH }] : undefined,
      traces: [
        { tone: 'guide', lines: zero },
        { tone: 'on', lines: steps('a', pulse(s)), fill: 0 },
        { tone: 'off', lines: steps('b', pulse(s)), fill: 0 },
      ],
      draw: (px, py) => (
        <>
          {old === undefined || !ghost ? null : (
            <>
              <path className="br-old" d={`M${px(0)} ${py(old)}H${px(SPAN)}`} />
              <text className="s-text" x={px(SPAN) - 4} y={py(18)} textAnchor="end">虚线：{ghost.name} {old.toFixed(1)} V</text>
            </>
          )}
          {mean === undefined || until < SPAN ? null : <path className="br-mean" d={`M${px(0)} ${py(mean)}H${px(SPAN)}`} />}
          {limits ? <text className="s-text is-limit" x={px(0) + 4} y={py(18)}>本例 {LOW}～{HIGH} V</text> : null}
        </>
      ),
    },
  ]
  return { lanes, columns: gaps }
}

export const margin = nano(MARGIN)
