import { useState } from 'react'
import { Dock, Stage, type Failure, type RoundProps } from '../kit/Game'
import { ease, useKept, useReducedMotion, useSim, useSize } from '../kit/hooks'
import { Craft, Creature, type Rig } from './art'
import { Board, PART_NAMES } from './Board'
import { BATTERY, BOOST, BUCK, flowOf, INVERTING, outputVolts, resultOf, type Layout, type Result, type Spot } from './physics'
import { Sea } from './Sea'

/** Half on, half off, all through this round: only the wiring changes. */
const DUTY = 0.5
/** Seconds of play per half of the first, slow cycle. */
const HALF = 1.1
const TRIP = 1.5

type Job = { want: 'buck' | 'boost' | 'inverting'; start: Layout; locked: Spot[]; flip?: boolean }
const JOBS: Job[] = [
  { want: 'buck', start: { in: 'valve', out: 'coil', low: 'switch' }, locked: ['out'] },
  { want: 'boost', start: BUCK, locked: [] },
  { want: 'inverting', start: { in: 'valve', out: 'switch', low: 'coil' }, locked: ['low'], flip: true },
]
const RIGS: Record<Job['want'], Rig> = { buck: 'dive', boost: 'fly', inverting: 'drill' }
const TARGETS = JOBS.map((j) => outputVolts(j.want, BATTERY, DUTY))

/** Layouts as numbers, because a round keeps numbers over a retry. */
const LAYOUTS: Layout[] = [
  BUCK, BOOST, INVERTING,
  { in: 'coil', out: 'switch', low: 'valve' },
  { in: 'valve', out: 'coil', low: 'switch' },
  { in: 'valve', out: 'switch', low: 'coil' },
]
const codeOf = (l: Layout) => LAYOUTS.findIndex((o) => o.in === l.in && o.out === l.out)

function whyNot(result: Result, parts: Layout, want: Job['want']): Failure {
  if (result === 'short')
    return parts.low === 'coil'
      ? { title: '电流停不下来，保险丝断了', hint: '线圈一直接在电池两端，开关管不到它，电流越来越大。没有保险丝，真的会起火。让开关守在电池这边。' }
      : { title: '短路，保险丝断了', hint: '开关一通，电就从电池正极直接流回负极。这条路上得有线圈。真的电池要是没接保险丝，电线会烧红，电池会起火。' }
  if (result === 'spark' && parts.low === 'coil')
    return { title: '啪！开关打坏了', hint: '线圈里的电流往下走。开关断了，它要绕过小船，再回到线圈上头。看看单向阀的箭头，挡没挡路。' }
  if (result === 'spark')
    return { title: '啪！开关打坏了', hint: '开关一断，线圈里的电流没路走，电压瞬间冲得很高，把开关打坏。它走的那条路上，要有单向阀来接班。' }
  if (result === 'dead') return { title: '没有动静', hint: '单向阀的箭头，正好挡住了电池的电。换个位置，或者掉个头。' }
  if (want === 'boost') return { title: '只会往下潜', hint: '线圈在小船这边，电压只会变低。把线圈换到电池这边试试。' }
  return { title: '方向不对', hint: '再换一换零件的位置。' }
}

export function Assemble({ step, nextStep, win, fail, live, misses, kept }: RoundProps) {
  const job = JOBS[step]
  const [code, setCode] = useKept(kept, 'layout', codeOf(JOBS[0].start))
  const [back, setBack] = useKept(kept, 'turned', 0)
  const [going, setGoing] = useState(false)
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const still = useReducedMotion()
  const parts = LAYOUTS[code]
  const turned = back === 1
  const result = resultOf(parts, turned)
  const works = result === 'buck' || result === 'boost' || result === 'inverting'
  const good = result === job.want
  // Somebody who is stuck gets the coil put in its place.
  const eased = step === 1 && misses >= 2 && parts.in === 'coil'
  const locked = eased ? (['in'] as Spot[]) : job.locked

  const s = useSim(live, () => ({ time: 0, t: 0, volts: 0, away: 0, rig: undefined as Rig | undefined }), (s, dt) => {
    s.time += dt
    if (!going) return
    s.t += dt
    if (works) {
      const goal = outputVolts(result, BATTERY, DUTY)
      if (s.t > HALF * 2) {
        s.rig = RIGS[result]
        s.volts = ease(s.volts, goal, dt, 0.3)
      }
      if (s.t < HALF * 2 + TRIP) return
      if (!good) return fail(whyNot(result, parts, job.want))
      if (step === JOBS.length - 1) return win()
      setCode(codeOf(JOBS[step + 1].start))
      setBack(0)
      setGoing(false)
      Object.assign(s, { t: 0, volts: 0, rig: undefined })
      return nextStep()
    }
    const over = result === 'short' ? 1.5 : result === 'spark' ? HALF + 1.2 : 1.8
    if (s.t > over) fail(whyNot(result, parts, job.want))
  })

  // One slow cycle to follow the current, then it speeds up until it is only a flicker.
  const beat = s.t < HALF * 2 ? s.t / (HALF * 2) : still ? 0.2 : (s.t * 2.2) % 1
  const closed = going && beat < 0.5
  const bang = !going ? undefined
    : result === 'short' && s.t > 0.55 ? 'battery' as const
    : result === 'spark' && s.t > HALF ? (['in', 'out', 'low'] as Spot[]).find((k) => parts[k] === 'switch')
    : undefined
  const flow = !going || bang ? undefined : closed ? flowOf(parts, turned).on : flowOf(parts, turned).off

  const compact = height < 200
  const low = job.want === 'inverting' ? -16 : -5
  const y = (v: number) => 14 + ((29 - v) / (29 - low)) * (height - 18)
  const size = compact ? 0.62 : 0.9
  const homeX = width * 0.34
  const targetX = width * 0.76
  const arrived = going && works && good && s.t > HALF * 2 + 1
  const craftX = arrived || (going && works && s.t > HALF * 2) ? homeX + (targetX - homeX - 74 * size) * Math.min(1, (s.t - HALF * 2) / 1.1) : homeX
  const broken = bang !== undefined
  // Without power the boat lies on the sea bed, at 0 V.
  const craftY = y(s.volts) - (s.volts < -1 ? 0 : 20 * size)

  return (
    <>
      <Stage>
        <div className="g-panel sea-panel board-panel">
          <Board
            parts={parts}
            turned={turned}
            closed={closed}
            flow={flow}
            hot={result === 'short'}
            bang={bang}
            locked={locked}
            busy={going}
            battery="12 V"
            onSwap={(a, b) => setCode(codeOf({ ...parts, [a]: parts[b], [b]: parts[a] }))}
          />
        </div>
        <div className="g-panel sea-panel" ref={ref}>
          {width > 0 ? (
            <Sea
              width={width}
              height={height}
              sea={BATTERY}
              y={y}
              time={still ? 0 : s.time}
              ticks={job.want === 'inverting' ? [0, 12] : [0, 12, 24]}
              summary={`海面 12 伏，小船在 ${s.volts.toFixed(0)} 伏，目标 ${TARGETS[step].toFixed(0)} 伏`}
            >
              {job.want === 'inverting' ? (
                <Chest x={targetX} y={y(TARGETS[step])} size={size} open={arrived} />
              ) : (
                <Creature kind={job.want === 'buck' ? 'octopus' : 'gull'} x={targetX} y={y(TARGETS[step])} time={still ? 0 : s.time} size={size * 1.15} />
              )}
              <text className="sea-text is-target" x={targetX + 34 * size} y={y(TARGETS[step]) + 5}>
                {['6 V', '24 V', '−12 V'][step]}
              </text>
              <Craft
                x={craftX}
                y={craftY}
                rig={s.rig ?? 'dive'}
                mood={broken ? 'dead' : arrived ? 'happy' : going && works ? 'happy' : going ? 'worried' : 'sleepy'}
                turn={!still && going && works ? s.time : 0}
                size={size}
                smoke={broken}
              />
              {going && works && s.t > HALF * 2 ? (
                <text className="sea-text is-now" x={craftX} y={craftY + (s.volts < -1 ? -30 : 36) * size + (s.volts < -1 ? 0 : 6)} textAnchor="middle">
                  {s.volts.toFixed(1).replace('-', '−')} V
                </text>
              ) : null}
            </Sea>
          ) : null}
          <span className="g-plot-title">{going && s.t < HALF * 2 && !bang ? (closed ? '开关通' : '开关断') : '海面就是电池的电压'}</span>
        </div>
      </Stage>
      <Dock>
        <div className="g-dock-row board-dock">
          <p className="board-tip">
            {eased ? '线圈放对了。剩下两个，再试试换位。'
              : step === 0 ? '点一个零件，再点另一个，它们就换位。也可以拖。'
              : step === 1 ? '还是这三个零件。开关仍然是一半时间通，一半时间断。'
              : `${PART_NAMES.valve}可以掉头了。电只能顺着箭头走。`}
          </p>
          {job.flip ? (
            <button type="button" className="board-flip" disabled={going} aria-pressed={turned} onClick={() => setBack(turned ? 0 : 1)}>
              单向阀掉头
            </button>
          ) : null}
          <button type="button" className="g-btn" data-main-control disabled={going} onClick={() => setGoing(true)}>
            通电
          </button>
        </div>
      </Dock>
    </>
  )
}

const Chest = ({ x, y, size, open }: { x: number; y: number; size: number; open: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`} stroke="#13233c" strokeWidth="3" strokeLinejoin="round">
    {open ? <circle r="34" fill="#ffd35c" opacity="0.55" stroke="none" /> : null}
    <path d={open ? 'M-24 -6l5 -22q19 -10 40 0l3 22z' : 'M-24 -4q0 -18 24 -18t24 18z'} fill="#c9772b" />
    <rect x="-24" y="-4" width="48" height="24" rx="3" fill="#d98a3a" />
    <rect x="-5" y="-2" width="10" height="11" rx="2" fill="#ffc62e" />
  </g>
)
