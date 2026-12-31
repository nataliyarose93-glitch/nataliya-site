import { useMemo, type ReactNode } from 'react'
import type { Mood } from '../how-smps-works/art'
import { Scope, type Lane, type Tone } from '../kit/Scope'
import { usePlayhead } from '../kit/usePlayhead'
import { Bench } from '../pfc/Bench'
import { averagesAt, LOWEST, momentAt, SOCKET, SPAN, type Moment, type Run } from '../pfc/physics'
import {
  AGED, CUT, FLOOR, lowestOf, mainsAt, momentOf, mostAmps, outage, sinking, SOCKET_GOAL, wattsAt, type Customer, type Outage,
} from './physics'
import { amp, kw, ms } from './units'

const DOTS = 3
/** Mains volts drawn as high as one ampere of current. */
const VOLTS_PER_AMP = 9

type Timing = {
  live: boolean
  /** How far the picture has been drawn, in half cycles. */
  shown?: number
  /** Not there yet: the old picture stands still. */
  waiting?: boolean
  /** Plays only up to here. */
  until?: number
}

type Px = (t: number) => number
const trace = (run: Run, px: Px, y: (m: Moment) => number, until = SPAN) =>
  run.moments.filter((m) => m.t <= until + 1e-9).map((m, i) => `${i ? 'L' : 'M'}${px(m.t).toFixed(1)} ${y(m).toFixed(1)}`).join('')

/** The moment on screen, and how much of the picture there is. */
function useTiming(run: Run, { live, shown, waiting = false, until = SPAN }: Timing) {
  const drawing = shown !== undefined
  const head = usePlayhead(live && !waiting && !drawing, until, until)
  // A card tells how it ended, so the circuit shows the end.
  const at = drawing ? shown : live ? Math.min(head.at, until) : until
  return { at, end: drawing ? shown : until, moment: momentAt(run, at), head: waiting || drawing ? undefined : head, still: { ...head, at } }
}

const FOOT = '慢放 100 倍 · 按住波形，停在那一刻'
const footOf = ({ waiting, shown }: Timing, foot: string) => (waiting ? '这是上次的波形 · 开始后才有新的' : shown === undefined ? foot : '慢放')

type FrameProps = {
  timing: ReturnType<typeof useTiming>
  waiting?: boolean
  state: string
  tone: 'on' | 'off'
  flag: { text: string; tone: Tone }
  colours: string
  mood: Mood
  hot?: boolean
  stopped?: boolean
  /** No mains, so the switch rests. */
  resting?: boolean
  read: { mains: string; bus: string; load: string }
  loadNo?: number
  lanes: Lane[]
  columns: { from: number; to: number }[]
  dot: { lane: string; value: number }
  foot: string
}

/** The circuit of level 6 beside its waveforms, at the same moment. */
function Frame({ timing: { at, moment, head, still }, waiting, state, tone, flag, colours, mood, hot, stopped, resting, read, loadNo, lanes, columns, dot, foot }: FrameProps) {
  const quiet = waiting || stopped
  return (
    <div className="g-stage pfc-stage">
      <Bench
        state={state}
        head={head}
        colours={colours}
        now={quiet ? undefined : { amps: averagesAt(moment), charge: at * DOTS, tone }}
        gate={quiet || resting ? 'open' : 'both'}
        mood={mood}
        hot={hot}
        loadNo={loadNo}
        read={{ mains: read.mains, coil: waiting ? undefined : amp(Math.abs(moment.amps)), bus: waiting ? undefined : read.bus, load: read.load }}
      />
      <Scope
        span={SPAN}
        lanes={lanes}
        columns={columns}
        playhead={waiting ? undefined : still}
        flag={flag}
        dot={dot}
        summary={waiting ? '上次的波形' : state}
        foot={foot}
        faded={waiting}
      />
    </div>
  )
}

/** The highest point of the current that a socket of this size may carry. */
const LIMIT = SOCKET * Math.SQRT2

/* —— The mains sinks —— */

type SinkProps = Timing & { customer: Customer; knee: number; old?: { customer: Customer; knee: number } }

export function Sinking({ customer, knee, old, ...times }: SinkProps) {
  const { waiting = false, shown } = times
  const { watts: full, busy } = customer
  const run = useMemo(() => sinking(knee, full), [knee, full])
  const before = useMemo(() => old && sinking(old.knee, old.customer.watts), [old])
  const timing = useTiming(run, times)
  const { at, moment, end } = timing
  const mains = mainsAt(at)
  const less = mains < knee
  const amps = mostAmps(Math.max(knee, mains), full)
  const volts = Math.round(mains)
  const state = waiting ? '换了条件，还没开始'
    : less ? `电网 ${volts} V：少给一点，电流停住了`
    : at <= 1 ? `电网 ${volts} V：给满 ${kw(full)}`
    : `电网 ${volts} V：还给满，电流在变大`

  const { lanes, columns } = useMemo(() => {
    const from = momentOf(knee)
    const [asked, given] = waiting && old ? [old.customer, old.knee] : [customer, knee]
    const seen = (t: number) => Math.min(end, t)
    const over = run.moments.filter((m) => m.t <= end && Math.abs(m.amps) > LIMIT)
    const most = mostAmps(given, asked.watts)
    // Before the guess the numbers would give the answer away.
    const known = shown === undefined && (waiting || end === SPAN)
    const lanes: Lane[] = [
      {
        id: 'mains', no: 1, title: <>电压 <b className="pfc-violet">电流</b></>, share: 1, y: [-345, 345], traces: [],
        note: known ? <>电流最大 <em className={most > SOCKET_GOAL ? 'is-bad' : undefined}>{amp(most)}</em></> : undefined,
        draw: (px, py) => {
          const volt = (m: Moment) => py(m.volts)
          const current = (m: Moment) => py(m.amps * VOLTS_PER_AMP)
          return (
            <>
              <path className="pfc-base" d={`M${px(0)} ${py(0)}H${px(SPAN)}`} />
              {before ? (
                <>
                  {waiting ? <path className="pfc-volts" d={trace(before, px, volt)} /> : null}
                  <path className={waiting ? 'pfc-current' : 'pfc-old'} d={trace(before, px, current)} />
                </>
              ) : null}
              {waiting ? null : (
                <>
                  <path className="pfc-volts" d={trace(run, px, volt, end)} />
                  <path className="pfc-current" d={trace(run, px, current, end)} />
                  <path className="spec-over" d={over.map((m, i) => `${over[i - 1] && m.t - over[i - 1].t < 0.03 ? 'L' : 'M'}${px(m.t).toFixed(1)} ${current(m).toFixed(1)}`).join('')} />
                </>
              )}
              {[1, -1].map((side) => <path key={side} className="pfc-limit" d={`M${px(0)} ${py(side * LIMIT * VOLTS_PER_AMP)}H${px(SPAN)}`} />)}
              <text className="s-text is-limit" x={px(SPAN) - 2} y={py(-LIMIT * VOLTS_PER_AMP) + 13} textAnchor="end">本例 16 A 插座（最高点 {LIMIT.toFixed(1)} A）</text>
              {waiting || end < from ? null : <path className="pfc-event" d={`M${px(from)} ${py(345)}V${py(-345)}`} />}
            </>
          )
        },
      },
      {
        id: 'power', no: 4, title: '能给的功率', share: 0.95, y: [1500, 3250], traces: [],
        note: known ? `${FLOOR} V 时 ${kw(wattsAt(FLOOR, given, asked.watts))}` : undefined,
        draw: (px, py) => {
          const start = momentOf(given)
          const low = (t: number) => py(wattsAt(mainsAt(t), given, asked.watts))
          const until = waiting ? SPAN : end
          return (
            <>
              <path className="spec-power is-on" d={`M${px(0)} ${py(asked.watts)}H${px(Math.min(until, start))}`} />
              {until > start ? <path className="spec-power is-off" d={`M${px(start)} ${py(asked.watts)}L${px(Math.min(until, 9))} ${low(Math.min(until, 9))}H${px(until)}`} /> : null}
              <path className="spec-asked" d={`M${px(0)} ${py(asked.watts) - 7}H${px(momentOf(asked.busy))}v14`} />
              <text className="s-text is-event" x={px(0) + 2} y={py(asked.watts) + 17}>客户：{asked.busy} V 以上，要满 {kw(asked.watts)}</text>
              {waiting || end < start ? null : <path className="pfc-event" d={`M${px(start)} ${py(3250)}V${py(1500) - 14}`} />}
              <text className="s-text is-event" x={px(start)} y={py(1500)} textAnchor="middle">{given} V</text>
              {[220, 209, 198, 187, 176].filter((v) => Math.abs(momentOf(v) - start) > 1.6).map((v) => (
                <text key={v} className="s-text" x={px(momentOf(v))} y={py(1500)} textAnchor="middle">{v} V</text>
              ))}
            </>
          )
        },
      },
    ]
    return { lanes, columns: waiting ? [] : [{ from: 0, to: seen(from) }] }
  }, [run, before, waiting, end, shown, knee, customer, old])

  return (
    <Frame
      timing={timing}
      waiting={waiting}
      state={state}
      tone={less ? 'off' : 'on'}
      flag={{ text: less ? '少' : '满', tone: less ? 'off' : 'on' }}
      colours="蓝、绿只表示给满和少给"
      mood={waiting ? 'sleepy' : less && mains > busy ? 'worried' : 'happy'}
      hot={!waiting && amps > SOCKET}
      loadNo={4}
      read={{ mains: `${volts}\u00a0V`, bus: `${Math.round(moment.bus)}\u00a0V`, load: kw(waiting && old ? old.customer.watts : wattsAt(mains, knee, full)) }}
      lanes={lanes}
      columns={columns}
      dot={{ lane: 'power', value: moment.watts }}
      foot={footOf(times, '把慢慢的下降挤在一起 · 按住波形，停在那一刻')}
    />
  )
}

/* —— The mains is gone —— */

type OutageProps = Timing & { event: Outage; farads: number; note?: ReactNode; old?: { event: Outage; farads: number } }

export function Interrupted({ event, farads, old, ...times }: OutageProps) {
  const { waiting = false, shown } = times
  const run = useMemo(() => outage(event, farads), [event, farads])
  const worn = useMemo(() => outage(event, farads * AGED), [event, farads])
  const before = useMemo(() => old && outage(old.event, old.farads), [old])
  const timing = useTiming(run, times)
  const { at, moment, end } = timing
  const stopped = !waiting && run.stop !== undefined && at >= run.stop.at
  const back = CUT + event.lasts
  const gone = at >= CUT && at < back
  const state = waiting ? '换了条件，还没开始'
    : stopped ? `停机了，母线上还有 ${run.stop!.volts} V`
    : gone ? '断电了：音响全靠电容'
    : at < CUT ? '电网正常：母线轻轻起伏'
    : '来电了：给音响，也给电容补电'

  const lanes = useMemo((): Lane[] => {
    const now = waiting && old ? old.event : event
    const known = shown === undefined && (waiting || end > CUT)
    const lowest = Math.round(lowestOf(waiting && before ? before : run))
    const until = Math.min(end, CUT + now.lasts)
    const cut = (px: Px, top: number, bottom: number) =>
      waiting || end <= CUT ? null : <rect className="spec-gone" x={px(CUT)} y={top} width={px(until) - px(CUT)} height={bottom - top} />
    return [
      {
        id: 'mains', no: 1, title: <>电压 <b className="pfc-violet">电流</b></>, share: 0.8, y: [-345, 345], traces: [],
        note: waiting || end > CUT ? `断电 ${ms(now.lasts)}` : undefined,
        draw: (px, py) => {
          const volt = (m: Moment) => py(m.volts)
          const current = (m: Moment) => py(m.amps * VOLTS_PER_AMP)
          return (
            <>
              {cut(px, py(345), py(-345))}
              <path className="pfc-base" d={`M${px(0)} ${py(0)}H${px(SPAN)}`} />
              {waiting && before ? (
                <>
                  <path className="pfc-volts" d={trace(before, px, volt)} />
                  <path className="pfc-current" d={trace(before, px, current)} />
                </>
              ) : null}
              {waiting ? null : (
                <>
                  <path className="pfc-volts" d={trace(run, px, volt, end)} />
                  <path className="pfc-current" d={trace(run, px, current, end)} />
                </>
              )}
            </>
          )
        },
      },
      {
        id: 'bus', no: 3, title: '母线电压', share: 1.45, y: [342, 414], traces: [],
        note: known ? (run.stop && !waiting ? <>掉到 <em className="is-bad">{lowest} V</em></> : <>最低 {lowest} V</>) : undefined,
        draw: (px, py) => {
          const bus = (m: Moment) => py(m.bus)
          return (
            <>
              {cut(px, py(414), py(342))}
              <path className="pfc-limit" d={`M${px(0)} ${py(LOWEST)}H${px(SPAN)}`} />
              <text className="s-text" x={px(0) + 2} y={py(LOWEST) - 4}>本例最低 {LOWEST} V</text>
              {before ? <path className={waiting ? 'pfc-bus' : 'pfc-old'} d={trace(before, px, bus)} /> : null}
              {waiting ? null : (
                <>
                  {end > CUT ? <path className="spec-worn" d={trace(worn, px, bus, end)} /> : null}
                  <path className="pfc-bus" d={trace(run, px, bus, end)} />
                  {end > back + 1 ? <text className="s-text is-worn" x={px(SPAN) - 2} y={py(LOWEST) - 5} textAnchor="end">虚线：用旧了，少 20%</text> : null}
                  {end > CUT ? <circle className="spec-start" cx={px(CUT)} cy={py(momentAt(run, CUT).bus)} r="4.5" /> : null}
                  {run.stop && run.stop.at <= end ? (
                    <path className="pfc-stop" d={`M${px(run.stop.at) - 6} ${py(LOWEST) - 6}l12 12m0 -12l-12 12`} />
                  ) : null}
                </>
              )}
            </>
          )
        },
      },
    ]
  }, [run, worn, before, waiting, end, shown, event, old, back])

  return (
    <Frame
      timing={timing}
      waiting={waiting}
      state={state}
      tone={gone ? 'off' : 'on'}
      flag={{ text: stopped ? '停' : gone ? '断' : '有', tone: gone || stopped ? 'off' : 'on' }}
      colours="蓝、绿只表示有电和断电"
      mood={waiting || stopped ? 'sleepy' : gone ? 'worried' : 'happy'}
      stopped={stopped}
      resting={gone}
      read={{
        mains: gone ? '没电' : '220\u00a0V',
        bus: `${Math.round(moment.bus)}\u00a0V`,
        load: kw(waiting && old ? old.event.watts : stopped ? 0 : event.watts),
      }}
      lanes={lanes}
      columns={[]}
      dot={{ lane: 'bus', value: moment.bus }}
      foot={footOf(times, FOOT)}
    />
  )
}
