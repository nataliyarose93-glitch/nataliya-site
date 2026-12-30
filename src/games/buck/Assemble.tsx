import { useEffect, useRef, useState } from 'react'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { useKept, useSim } from '../kit/hooks'
import { PART_NAMES } from './Board'
import {
  BATTERY, BOOST, BUCK, HALF_ON, INVERTING, LAYOUT_OF, PERIOD, resultOf, TARGETS, works,
  type Kind, type Layout, type Result, type Spot,
} from './physics'
import { Scene, SLOW, SPAN, type Setting } from './Scene'

type Job = {
  want: Kind; start: Layout; locked: Spot[]; flip?: boolean
  range: [number, number]; amps: [number, number]
  /** What the waveforms have just shown. */
  why: string
}
const JOBS: Job[] = [
  {
    want: 'buck', start: { in: 'valve', out: 'coil', low: 'switch' }, locked: ['out'],
    range: [-3, 28], amps: [0, 0.6],
    why: '开关通，中间点是 12 V；开关断，差不多 0 V。各占一半，线圈和电容把它们抹平，就是 6 V 左右。',
  },
  {
    want: 'boost', start: BUCK, locked: [],
    range: [-3, 28], amps: [0, 3],
    why: '开关通，线圈存能；开关一断，线圈和电池串在一起往上推，中间点跳到输入上面，有 24 V 左右。',
  },
  {
    want: 'inverting', start: { in: 'valve', out: 'switch', low: 'coil' }, locked: ['low'], flip: true,
    range: [-17, 17], amps: [0, 1.6],
    why: '开关通，线圈存能；开关一断，线圈从输出那边抽电流，把输出拉到 0 V 下面。',
  },
]

/** Layouts as numbers, because a round keeps numbers over a retry. */
const LAYOUTS: Layout[] = [
  BUCK, BOOST, INVERTING,
  { in: 'coil', out: 'switch', low: 'valve' },
  { in: 'valve', out: 'coil', low: 'switch' },
  { in: 'valve', out: 'switch', low: 'coil' },
]
const codeOf = (l: Layout) => LAYOUTS.findIndex((o) => o.in === l.in && o.out === l.out)
const madeOf = (code: number, turned: boolean): Setting => ({ parts: LAYOUTS[code], turned, vin: BATTERY, duty: HALF_ON })
const GHOSTS = JOBS.map((j) => ({ ...madeOf(codeOf(LAYOUT_OF[j.want]), j.want === 'inverting'), name: '上一种接法' }))

function whyNot(result: Result, parts: Layout, want: Kind): Failure {
  if (result === 'short')
    return parts.low === 'coil'
      ? { title: '电流停不下来，保险丝断了', hint: '看波形 2：线圈一直接在电池两端，开关管不到它，电流只升不降。没有保险丝，真的会起火。让开关守在电池这边。' }
      : { title: '短路，保险丝断了', hint: '开关一通，电就从电池正极直接流回负极。这条路上得有线圈。真的电池要是没接保险丝，电线会烧红，电池会起火。' }
  if (result === 'spark' && parts.low === 'coil')
    return { title: '啪！开关打坏了', hint: '线圈里的电流往下走。开关断了，它要绕过小船，再回到线圈上头。看看单向阀的箭头，挡没挡路。' }
  if (result === 'spark')
    return { title: '啪！开关打坏了', hint: '开关一断，线圈里的电流没路走，波形 1 瞬间冲出屏幕，这么高的电压会把开关打坏。它走的那条路上，要有单向阀来接班。' }
  if (result === 'dead') return { title: '没有动静', hint: '单向阀的箭头，正好挡住了电池的电。换个位置，或者掉个头。' }
  if (want === 'boost') return { title: '只会往下潜', hint: '线圈在小船这边，输出只是方波的平均，不会比输入高。把线圈换到电池这边试试。' }
  return { title: '方向不对', hint: '再换一换零件的位置。' }
}

/** Seconds of play until something gives, or until the picture is complete. */
const FAST = 1
const SHOW = SLOW + FAST
const timeOf = (result: Result, parts: Layout) =>
  result === 'short' ? (parts.low === 'coil' ? SLOW : 0.5) : result === 'spark' ? SLOW / 2 : SHOW
/** The first cycle slowly enough to follow, then the rest of the screen. */
const drawn = (t: number) => (t < SLOW ? (t / SLOW) * PERIOD : PERIOD + ((t - SLOW) / FAST) * (SPAN - PERIOD))

export function Assemble({ step, nextStep, win, fail, live, misses, kept }: RoundProps) {
  const job = JOBS[step]
  const [code, setCode] = useKept(kept, 'layout', codeOf(JOBS[0].start))
  const [back, setBack] = useKept(kept, 'turned', 0)
  const [phase, setPhase] = useState<'edit' | 'run' | 'done'>('edit')
  const dock = useRef<HTMLDivElement>(null)
  const setting = madeOf(code, back === 1)
  const { parts, turned } = setting
  const result = resultOf(parts, turned)
  const good = result === job.want
  // Somebody who is stuck gets the coil put in its place.
  const eased = step === 1 && misses >= 2 && parts.in === 'coil'
  const locked = eased ? (['in'] as Spot[]) : job.locked
  const end = timeOf(result, parts)

  const s = useSim(live && phase === 'run', () => ({ t: 0 }), (s, dt) => {
    s.t += dt
    if (good) {
      if (s.t < SHOW) return
      s.t = 0
      setPhase('done')
    } else if (s.t > end + (works(result) ? 1.6 : 1.3)) fail(whyNot(result, parts, job.want))
  })
  const t = phase === 'run' ? s.t : 0
  const broken = phase === 'run' && t > end && !works(result) && result !== 'dead'
  const bang = !broken ? undefined
    : result === 'short' ? 'battery'
    : (['in', 'out', 'low'] as Spot[]).find((k) => parts[k] === 'switch')

  useEffect(() => {
    if (phase === 'done') dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
  }, [phase])

  const next = () => {
    if (step === JOBS.length - 1) return win()
    setCode(codeOf(JOBS[step + 1].start))
    setBack(0)
    setPhase('edit')
    nextStep()
  }

  return (
    <>
      <Scene
        setting={setting}
        live={live}
        powered={phase !== 'edit'}
        shown={phase === 'run' ? drawn(Math.min(t, end)) : SPAN}
        target={TARGETS[job.want]}
        range={job.range}
        amps={job.amps}
        ghost={phase === 'edit' && step > 0 ? GHOSTS[step - 1] : undefined}
        bang={bang}
        mood={bang ? 'dead' : undefined}
        locked={locked}
        onSwap={phase === 'edit' ? (a, b) => setCode(codeOf({ ...parts, [a]: parts[b], [b]: parts[a] })) : undefined}
      />
      <Dock>
        <div ref={dock} className="g-dock-row buck-dock">
          {phase === 'done' ? (
            <>
              <p className="buck-tip is-why" role="status">{job.why}</p>
              <button type="button" className="g-btn" data-main-control onClick={next}>
                {step === JOBS.length - 1 ? '看懂了' : '下一种'}
              </button>
            </>
          ) : (
            <>
              <p className="buck-tip">
                {eased ? '线圈放对了。剩下两个，再试试换位。'
                  : step === 0 ? '点一个零件，再点另一个，它们就换位。也可以拖。'
                  : step === 1 ? '还是这三个零件。开关仍然是一半时间通，一半时间断。'
                  : `${PART_NAMES.valve}可以掉头了。电只能顺着箭头走。`}
              </p>
              {job.flip ? (
                <button type="button" className="buck-flip" disabled={phase === 'run'} aria-pressed={turned} onClick={() => setBack(turned ? 0 : 1)}>
                  单向阀掉头
                </button>
              ) : null}
              <button type="button" className="g-btn" data-main-control disabled={phase === 'run'} onClick={() => setPhase('run')}>
                通电
              </button>
            </>
          )}
        </div>
      </Dock>
    </>
  )
}
