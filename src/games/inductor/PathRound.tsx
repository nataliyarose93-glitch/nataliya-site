import { useState } from 'react'
import { Bench } from '../kit/drawing'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { useKept, useSim } from '../kit/hooks'
import { Scope, type Lane } from '../kit/Scope'
import { SLOTS } from './board'
import { Circuit } from './Circuit'
import { coilAmps, FULL_AMPS, resultOf, SUPPLY, switchVolts, type Place, type Result, type Valve } from './physics'

const HENRIES = 220e-6
/** Seconds of play: still open, then closed, then open again. */
const LEAD = 0.5
const OPENS = LEAD + 1.4
const END = OPENS + 1.7
const FUSE = LEAD + 0.6
/** With the valve across the battery, the short does not wait for the switch. */
const EARLY_FUSE = 0.4
/** Real seconds per second of play. */
const SLOW = 140e-6

const PLACES: { place: Place; name: string }[] = [
  { place: 'supply', name: '电池旁边' },
  { place: 'switch', name: '开关旁边' },
  { place: 'coil', name: '线圈和灯旁边' },
]

const WHY: Record<Exclude<Result, 'round'>, Failure> = {
  spark: { title: '啪！开关又打坏了', hint: '断开以后，线圈里的电流还是没路走。这条路要能让它从灯出来，再转回线圈。真机上，这几百伏会打穿管子，也会电到人。' },
  short: { title: '短路，保险丝断了', hint: '电从单向阀直接抄了近路，没经过线圈和灯。再点它一下，掉个头。真机要是没接保险丝，电线会烧起来。' },
  stuck: { title: '关不掉了', hint: '电从单向阀绕过了开关：没接通它就在走，断开了也不停。换个位置。真机上，想停的时候停不下来，很危险。' },
}

type Idea = 'stop' | 'slow' | 'force'
const IDEAS: { id: Idea; text: string }[] = [
  { id: 'stop', text: '马上停下' },
  { id: 'slow', text: '慢慢停下' },
  { id: 'force', text: '硬往前冲' },
]

/** Coil current at `t` seconds of play. */
function ampsIn(t: number, result: Result) {
  // The valve feeds the lamp all along, so the coil has long settled.
  if (result === 'stuck') return FULL_AMPS
  if (t <= LEAD || result === 'short') return 0
  const top = coilAmps(0, HENRIES, true, (Math.min(t, OPENS) - LEAD) * SLOW)
  if (t <= OPENS) return top
  if (result === 'spark') return 0
  return coilAmps(top, HENRIES, false, (t - OPENS) * SLOW)
}

/** Round 1: what happens when the coil's current is cut off, and where it can go instead. */
export const PathRound = (p: RoundProps) => <Path key={p.step} {...p} />

function Path({ step, nextStep, win, fail, live, kept }: RoundProps) {
  const [idea, setIdea] = useState<Idea>()
  // Stays where it was after a miss, because the hint talks about turning it round.
  const [slot, setSlot] = useKept(kept, 'slot', -1)
  const [up, setUp] = useKept(kept, 'up', 0)
  const valve: Valve | undefined = slot < 0 ? undefined : { place: PLACES[slot].place, up: up === 1 }
  const [going, setGoing] = useState(false)
  const [seen, setSeen] = useState(false)
  const result = resultOf(valve)
  const shorted = result === 'short'
  const early = shorted && valve?.place === 'supply'
  const fuse = early ? EARLY_FUSE : FUSE

  const s = useSim(live && going, () => ({ t: 0 }), (s, dt) => {
    // The first try stops right after the bang, so that there is time to look at it.
    const end = shorted ? fuse + 0.8 : step === 0 ? OPENS + 0.9 : END
    s.t = Math.min(end, s.t + dt)
    if (s.t < end) return
    if (step === 1) return result === 'round' ? win() : fail(WHY[result as Exclude<Result, 'round'>])
    setGoing(false)
    setSeen(true)
  })

  const { t } = s
  const blown = shorted && t > fuse
  const closed = t > LEAD && t < OPENS && !blown
  const opened = t >= OPENS && !shorted
  const bang = opened && result === 'spark'
  const amps = t > 0 ? ampsIn(t, result) : 0
  const flows = early || result === 'stuck'
  const loop = blown || t <= (flows ? 0 : LEAD) || bang || (opened && amps < 0.02)
    ? undefined
    : shorted ? (valve?.place === 'supply' ? 'shortSupply' : 'shortCoil') : closed ? 'closed' : result === 'round' ? 'round' : 'stuck'
  const state = blown ? (early ? '开关还没接通，保险丝就断了' : '保险丝断了')
    : t === 0 && step === 1 ? '还没通电'
    : t <= LEAD ? (early ? '开关还断着，已经短路了' : flows ? '开关还断着，电已经在走' : '开关断着，没有电流')
    : shorted ? '短路：电不走线圈和灯了'
    : closed ? (flows ? '接通：电流早就爬上去了' : '接通：电池送电，电流往上爬')
    : bang ? '断开：没有路，电压冲到几百伏'
    : result === 'stuck' ? '断开了，电还在走'
    : amps < 0.02 ? '断开：电流转完了' : '断开：电流绕着圈，慢慢降'

  const tap = (i: number) => {
    if (going) return
    setSlot(i)
    setUp(slot === i ? 1 - up : 0)
  }

  return (
    <>
      <div className="g-stage d-stage">
        <Bench state={state} tone={loop === 'round' ? 'off' : closed && !shorted ? 'on' : undefined}>
          <Circuit
            closed={closed} loop={loop} amps={amps} moved={t * 6} henries={HENRIES} valve={valve}
            mood={bang || blown ? 'dead' : amps > 0.5 ? 'happy' : 'sleepy'}
            bang={bang ? 'switch' : blown ? 'battery' : undefined}
            label="电池、开关、线圈和小灯串成一圈"
          >
            {step === 1 ? PLACES.map(({ place, name }, i) => {
              const { at: [x, y], wires } = SLOTS[place]
              const used = valve?.place === place
              return (
                <g
                  key={place}
                  className={`coil-slot${used ? ' is-used' : ''}${going ? ' is-off' : ''}`}
                  role="button"
                  tabIndex={going ? -1 : 0}
                  aria-label={`${name}${used ? `，单向阀${place === 'switch' ? (valve.up ? '朝左' : '朝右') : valve.up ? '朝上' : '朝下'}，再按掉头` : '，放单向阀'}`}
                  data-slot={place}
                  onClick={() => tap(i)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' && e.key !== ' ') return
                    e.preventDefault()
                    tap(i)
                  }}
                >
                  {used ? null : <path className="coil-maybe" d={wires.map((w) => w.map(([a, b], i) => `${i ? 'L' : 'M'}${a} ${b}`).join('')).join('')} />}
                  <circle cx={x} cy={y} r="20" />
                  {used ? null : <path className="coil-plus" d={`M${x - 7} ${y}h14m-7 -7v14`} />}
                </g>
              )
            }) : null}
          </Circuit>
        </Bench>
        <Scope
          span={END}
          lanes={waves(t, result, blown ? fuse : END, early)}
          columns={t > LEAD && !early ? [{ from: LEAD, to: Math.min(t, shorted ? fuse : OPENS) }] : []}
          at={t > 0 ? t : undefined}
          flag={{ text: closed ? '通' : '断', tone: closed ? 'on' : 'off' }}
          dot={shorted ? undefined : { lane: 'current', value: amps }}
          summary={`${state}，线圈电流 ${amps.toFixed(1)} 安`}
          foot="慢放约 7 千倍"
        />
      </div>
      <Dock>
        {step === 0 && !idea ? (
          <Guess no={2} question="接通一会儿再断开。断开的一瞬间，线圈里的电流会？" options={IDEAS} onPick={setIdea} />
        ) : (
          <div className="g-dock-row">
            {step === 1 ? (
              <p className="coil-tip">{valve ? '箭头是电能走的方向。再点一次单向阀，它就掉头。' : '点一个 ＋，把单向阀放上去。电只能顺着箭头走。'}</p>
            ) : seen ? (
              <Verdicts items={[{ no: 2, right: idea === 'force', what: '硬往前冲', why: '线圈不让电流突然停。没有路，电压就冲到几百伏，把开关打坏。这样的电压也会电到人。' }]} />
            ) : (
              <p className="coil-tip">看好 2 号波形。这一步坏了不算输。</p>
            )}
            {step === 0 && seen ? (
              <button type="button" className="g-btn" data-main-control onClick={nextStep}>给它修条路</button>
            ) : (
              <button type="button" className="g-btn" data-main-control disabled={going || (step === 1 && !valve)} onClick={() => setGoing(true)}>接通，再断开</button>
            )}
          </div>
        )}
      </Dock>
    </>
  )
}

/** What the player has seen so far, up to `t`. */
function waves(t: number, result: Result, end: number, early: boolean): Lane[] {
  const until = Math.min(t, end)
  const curve = (from: number, to: number, y: (t: number) => number): [number, number][] =>
    to <= from ? [] : Array.from({ length: 25 }, (_, i) => from + ((to - from) * i) / 24).map((t) => [t, y(t)])
  const shut = Math.min(until, OPENS)
  const amps = (t: number) => ampsIn(t, result)
  const spark = result === 'spark' && t > OPENS
  /** Across the open switch, before it closes for the first time. */
  const before = early ? 0 : switchVolts(false, 0, result)
  // Just past the moment itself, so that the value belongs to the open switch.
  const after = (t: number) => Math.min(60, switchVolts(false, amps(Math.max(t, OPENS + 1e-6)), result))
  return [
    {
      id: 'switch', no: 1, title: '开关：通，还是断', share: 0.8, y: [0, 1],
      traces: [
        { tone: 'off', lines: [[[0, 0], [Math.min(until, LEAD), 0]], ...(until > OPENS ? [[[OPENS, 0], [until, 0]] as [number, number][]] : [])] },
        { tone: 'on', lines: until > LEAD ? [[[LEAD, 0], [LEAD, 1], [shut, 1], ...(until >= OPENS ? [[OPENS, 0] as [number, number]] : [])]] : [], fill: 0 },
      ],
    },
    {
      id: 'current', no: 2, title: '线圈里的电流', share: 1.8, y: [-0.1, 3.3],
      traces: [
        { tone: 'off', lines: [[[0, amps(0)], [Math.min(until, LEAD), amps(0)]], ...(until > OPENS ? [spark ? [[OPENS, amps(OPENS)], [OPENS, 0], [until, 0]] as [number, number][] : curve(OPENS, until, amps)] : [])] },
        { tone: 'on', lines: until > LEAD ? [curve(LEAD, shut, amps)] : [] },
      ],
    },
    {
      id: 'volts', no: 1, title: '开关两端的电压', share: 1.3, y: [-1, 34],
      traces: [
        { tone: 'off', lines: [[[0, before], [Math.min(until, LEAD), before]], ...(until > OPENS && !spark ? [curve(OPENS, until, after)] : [])] },
        { tone: 'on', lines: until > LEAD ? [[[LEAD, before], [LEAD, 0], [shut, 0]]] : [] },
      ],
      draw: (px, py) => (
        <>
          {spark ? (
            <>
              <path className="coil-spike" d={`M${px(OPENS)} ${py(0)}V${py(40)}h7V${py(SUPPLY)}`} />
              <path className="coil-after" d={`M${px(OPENS) + 7} ${py(SUPPLY)}H${Math.max(px(OPENS) + 7, px(until))}`} />
              <text className="s-text is-danger" x={px(OPENS) + 14} y={py(24)}>几百伏，画不下了</text>
            </>
          ) : before < SUPPLY ? null : <text className="s-text" x={px(0) + 2} y={py(SUPPLY) - 6}>12 V</text>}
        </>
      ),
    },
  ]
}
