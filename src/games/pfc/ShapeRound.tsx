import { useEffect, useMemo, useRef, useState } from 'react'
import type { Mood } from '../how-smps-works/art'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { useKept, useSize } from '../kit/hooks'
import { Scope, type Lane } from '../kit/Scope'
import { usePlayhead } from '../kit/usePlayhead'
import { useTrial } from '../kit/useTrial'
import { Bench } from './Bench'
import { Columns } from './Columns'
import {
  AIM, aimOf, BUS, coilAt, currentsOf, cyclesOf, EFFICIENCY, misshapeOf, NEAR, offBy, PERIOD, PILED, shapeOf, SLICES, SOCKET, ZOOM, zoomStart,
  type Cycle, type Shape,
} from './physics'

const SPAN = ZOOM * PERIOD
/** Seconds of play per switching cycle. */
const SLOW = 2.5
const DOTS = 6
const MOST = 30
const STEP = 0.5
/** Tops of the two current axes, in A. */
const ZOOM_TOP = 92
const TOP = 32
/** Only the middle conducts at first, as in a plain rectifier. */
const FIRST = 10
const START = [0, 0, 0, FIRST, FIRST, 0, 0, 0]
const inMiddle = (slice: number) => slice === 3 || slice === 4
const amp = (a: number) => (a > 999 ? '999+' : a.toFixed(a < 99.5 ? 1 : 0)) + '\u00a0A'

const QUESTIONS = [
  {
    ask: '这一段每次接通更久，线圈电流会冲得？', options: ['更高', '一样高', '更低'], right: 0,
    what: '更高', why: '爬得久，就冲得高，这一段进来的电流也多。',
  },
  {
    ask: '每一段都接通一样久，两头的电流会冲得？', options: ['更高', '一样高', '更低'], right: 2,
    what: '更低', why: '两头电压低，电流爬得慢。想贴住虚线，两头要接通更久。',
  },
]

const RUNAWAY = (slices: number[], amps: number): Failure => ({
  title: '电流越堆越高，开关炸了',
  hint: `第 ${slices.join('、')} 段接通太久，线圈来不及放空，电流一轮轮往上堆，到了 ${amp(amps)}。真的开关管会瞬间烧穿，碎片可能飞出来。`,
})

/** Slices whose on-time leaves the coil too little time to run empty. */
const tooLong = (cycles: Cycle[], slices: number[]) =>
  slices.filter((k) => cycles.some((c, n) => Math.floor((n * SLICES) / cycles.length) === k && c.duty > 1 - c.volts / BUS)).map((k) => k + 1)

/** The slice whose current is farthest from the dashed line. */
const farthest = (shape: Shape, slices: number[]) =>
  slices.reduce((a, b) => (Math.abs(shape.slices[b] - aimOf(b)) > Math.abs(shape.slices[a] - aimOf(a)) ? b : a))

/** Step 1: only the two slices in the middle, against the dashed line. */
function missed(shape: Shape, cycles: Cycle[]): Failure | undefined {
  const top = Math.max(...cycles.map((c) => c.top))
  if (shape.amps > PILED) return RUNAWAY(tooLong(cycles, [3, 4]), top)
  for (const k of [3, 4]) {
    const off = offBy(shape, k)
    if (Math.abs(off) <= NEAR) continue
    const numbers = `第 ${k + 1} 段平均 ${amp(shape.slices[k])}，虚线要 ${amp(aimOf(k))}。`
    return off < 0
      ? { title: '还没够到虚线', hint: `${numbers}接通再久一点，让电流冲得更高。真的电源进来的电不够，母线会往下掉，最后停机。` }
      : { title: '冲过虚线了', hint: `${numbers}接通短一点。要是整条都冲过虚线，真的电源进来的电就用不完，母线会一直往上涨，要停机保护。` }
  }
}

/** Step 2: the whole half cycle. */
function misshaped(shape: Shape, cycles: Cycle[]): Failure | undefined {
  const why = misshapeOf(shape)
  if (!why) return
  const kw = `${((shape.watts * EFFICIENCY) / 1000).toFixed(1)}\u00a0kW`
  const slices = Array.from({ length: SLICES }, (_, k) => k)
  if (why === 'piled')
    return RUNAWAY(tooLong(cycles, slices), Math.max(...cycles.map((c) => c.top)))
  if (why === 'overload')
    return {
      title: `${amp(shape.amps)}，超过了 16 A 插座`,
      hint: `真的断路器，超一两安可能一个多小时都不跳，电线和插头一直发热，会起火。${
        shape.powerFactor < 0.95 ? '电流都挤在几段里。高出虚线的压下去，低的补上来。' : '把高出虚线的柱子压低一点。'}`,
    }
  if (why === 'little')
    return { title: `只送出 ${kw}，不够用`, hint: '真的电源进来的电不够，母线会往下掉，最后停机。看哪一段还低于虚线，让它接通再久一点。' }
  if (why === 'much')
    return { title: `送出 ${kw}，用不完`, hint: '用不完的电会堆在母线电容里，电压一路涨。真的电源要停机保护，不然电容会爆裂。把高出虚线的柱子压低一点。' }
  return {
    title: `和电压只像 ${(shape.powerFactor * 100).toFixed(1)}%`,
    hint: `第 ${farthest(shape, slices) + 1} 段离虚线最远。电流走了样，电线白白多发热，还会干扰同一条线上的设备。本例要像 98%。`,
  }
}

/** Each step has its own answer. The columns carry over. */
export const ShapeTheCurrent = (p: RoundProps) => <Shaping key={p.step} {...p} />

function Shaping({ step, nextStep, win, fail, live, kept }: RoundProps) {
  const [columns, setColumns] = useState(() => START.map((d, i) => kept.get(`d${i}`) ?? d))
  const [picked, setPicked] = useKept(kept, `picked-${step}`, 0)
  const [seen, setSeen] = useKept(kept, `seen-${step}`, step)
  const [at, setAt] = useKept(kept, `at-${step}`, step === 0 ? 3 : picked ? 0 : 3)
  const question = QUESTIONS[step]
  const free = (slice: number) => step === 1 || inMiddle(slice)

  const { cycles, shape } = useMemo(() => {
    const cycles = cyclesOf(columns.map((d) => d / 100))
    return { cycles, shape: shapeOf(cycles) }
  }, [columns])
  const zoom = cycles.slice(zoomStart(at), zoomStart(at) + ZOOM)

  const head = usePlayhead(live, SPAN, SLOW * ZOOM)
  const now = coilAt(zoom, head.at)
  const trial = useTrial(live, 0.9, () => {
    const failure = step === 0 ? missed(shape, cycles) : misshaped(shape, cycles)
    if (failure) {
      setAt(farthest(shape, START.map((_, i) => i).filter(free)))
      return fail(failure)
    }
    if (step === 0) return nextStep()
    win(`3 kW 左右，插座只要 ${amp(shape.amps)}，和电压像 ${(shape.powerFactor * 100).toFixed(0)}%。`)
  })
  const locked = !picked || trial.running
  const commit = () => {
    if (!locked && seen) trial.start()
  }

  const dock = useRef<HTMLDivElement>(null)
  const asked = useRef(picked === 0 && step === 0)
  useEffect(() => {
    if (picked && !asked.current) return
    if (picked) dock.current?.closest('.g-body')?.querySelector<HTMLElement>('.pfc-pad [data-main-control]')?.focus({ preventScroll: true })
    else if (step > 0) dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
    asked.current = picked === 0
  }, [picked, step])

  const change = (index: number, value: number) => {
    kept.set(`d${index}`, value)
    setColumns((now) => now.map((d, i) => (i === index ? value : d)))
  }
  const answer = (n: number) => {
    // The same on-time everywhere, for the answer to be seen at the edge.
    if (step === 1) {
      const same = Math.round((columns[3] + columns[4]) / 2 / STEP) * STEP
      START.forEach((_, i) => change(i, same))
      setAt(0)
    }
    setPicked(n)
  }
  const over = shape.amps > SOCKET
  const failed = !live
  const piled = shape.amps > PILED
  const good = !misshapeOf(shape)
  const mood: Mood = failed && piled ? 'dead' : good ? 'happy' : 'worried'
  const state = failed && piled ? '开关烧穿了' : now.phase === 'on' ? '开关通：线圈存能，音响靠电容'
    : now.phase === 'off' ? '开关断：线圈和电网一起推向母线'
    : '开关断：线圈放空了，等下一次'

  return (
    <>
      <div className="g-stage pfc-stage">
        <Bench
          state={state}
          head={head}
          colours="蓝、绿只表示开关通和断"
          now={failed && piled ? undefined : { amps: currentsOf(now), charge: (head.at / PERIOD) * DOTS, tone: now.phase === 'on' ? 'on' : 'off' }}
          gate={now.phase === 'on' ? 'closed' : 'open'}
          mood={mood}
          read={{ mains: '220\u00a0V', coil: now.phase === 'empty' ? '0 A' : `${now.amps.toFixed(0)} A ${now.phase === 'on' ? '↗' : '↘'}`, bus: `约 ${BUS}\u00a0V`, load: '3 kW' }}
          hot={failed && over && !piled}
          bang={failed && piled ? 'switch' : undefined}
        />
        <div className="pfc-side">
          <Zoom zoom={zoom} slice={at} mean={shape.slices[at]} head={head} state={state} now={now} />
          <div className="g-panel pfc-shape">
            <Wave shape={shape} at={at} pickedOut={step === 0} />
            <Columns
              values={columns}
              onChange={(index, value) => {
                change(index, value)
                setSeen(1)
              }}
              max={MOST}
              step={STEP}
              at={at}
              onAt={setAt}
              free={(i) => !locked && free(i)}
              onEnter={commit}
            />
          </div>
        </div>
      </div>
      <Dock>
        <div ref={dock}>
          {picked ? (
            <div className="g-dock-row pfc-dock">
              {seen ? (
                <Verdicts items={[{ no: 2, right: picked === question.right + 1, what: question.what, why: question.why }]} />
              ) : (
                <p className="pfc-tip">上下拖第 4、5 根柱子。柱子越高，这一段每次接通越久。</p>
              )}
              <button type="button" className="g-btn" disabled={locked || !seen} onClick={commit}>
                就用它
              </button>
            </div>
          ) : (
            <Guess no={2} question={question.ask} options={question.options.map((text, i) => ({ id: String(i + 1), text }))} onPick={(id) => answer(Number(id))} />
          )}
        </div>
      </Dock>
    </>
  )
}

type ZoomProps = {
  zoom: Cycle[]; slice: number; mean: number; state: string
  head: ReturnType<typeof usePlayhead>; now: ReturnType<typeof coilAt>
}

/** Three switching cycles from the middle of one slice. */
function Zoom({ zoom, slice, mean, head, state, now }: ZoomProps) {
  const key = zoom.map((c) => `${c.start} ${c.top}`).join()
  const { lanes, columns } = useMemo(() => {
    const [on, off]: [number, number][][][] = [[], []]
    zoom.forEach((c, n) => {
      const from = n * PERIOD
      const mid = from + c.duty * PERIOD
      if (c.duty > 0) on.push([[from, c.start], [mid, c.top]])
      off.push([[mid, c.top], [mid + c.fall, c.end], [from + PERIOD, c.end]])
    })
    const highest = Math.max(...zoom.map((c) => c.top))
    // A runaway current shrinks the picture, so that it stays on the screen.
    const roof = Math.max(ZOOM_TOP, 1.08 * highest)
    const lane: Lane = {
      id: 'coil',
      no: 2,
      title: `第 ${slice + 1} 段的线圈电流`,
      note: zoom[1].duty > 0 ? `通 ${(zoom[1].duty * PERIOD * 1e6).toFixed(1)} µs → 冲到 ${amp(highest)}` : '没有接通',
      share: 1,
      y: [0, roof],
      traces: [{ tone: 'off', lines: off, fill: 0 }, { tone: 'on', lines: on, fill: 0 }],
      draw: (px, py) => {
        const y = py(mean)
        return (
          <>
            <path className="pfc-mean" d={`M${px(0)} ${y}H${px(SPAN)}`} />
            <text className="s-text is-mean" x={px(SPAN) - 2} y={y - 5} textAnchor="end">平均 {amp(mean)}</text>
          </>
        )
      },
    }
    return { lanes: [lane], columns: zoom.map((c, n) => ({ from: n * PERIOD, to: (n + c.duty) * PERIOD })) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- compared by value
  }, [key, slice, mean])
  return (
    <Scope
      span={SPAN}
      lanes={lanes}
      columns={columns}
      summary={`${state}，线圈 ${now.amps.toFixed(0)} 安`}
      playhead={head}
      flag={{ text: now.phase === 'on' ? '通' : now.phase === 'off' ? '断' : '空', tone: now.phase === 'on' ? 'on' : 'off' }}
      dot={{ lane: 'coil', value: now.amps }}
    />
  )
}

const HEAD = 34
const SIDE = 12

/** Half a mains cycle of input current, with the slice that is under the glass. */
function Wave({ shape, at, pickedOut }: { shape: Shape; at: number; pickedOut: boolean }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const base = height - 3
  const x = (t: number) => SIDE + t * (width - 2 * SIDE)
  const y = (a: number) => Math.max(HEAD - 6, base - (a / TOP) * (base - HEAD))
  const line = [[0, 0] as const, ...shape.points.filter((_, i) => i % 3 === 0), [1, 0] as const]
    .map(([t, a], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(a).toFixed(1)}`).join('')
  const aim = Array.from({ length: 61 }, (_, i) => `${i ? 'L' : 'M'}${x(i / 60).toFixed(1)} ${y(AIM * Math.sin((Math.PI * i) / 60)).toFixed(1)}`).join('')
  const [from, to] = [x(at / SLICES), x((at + 1) / SLICES)]
  const kw = ((shape.watts * EFFICIENCY) / 1000).toFixed(1)
  const alike = (shape.powerFactor * 100).toFixed(0)
  return (
    <div className="pfc-wave" ref={ref}>
      {width > 0 ? (
        <svg width={width} height={height} role="img" aria-label={`插座电流 ${shape.amps.toFixed(1)} 安，送出 ${kw} 千瓦，和电压像 ${alike}%`}>
          <path className="pfc-lens" d={`M0 0H${width}L${to} 14V${base}H${from}V14Z`} />
          <path className="pfc-current-fill" d={`${line}Z`} />
          <path className="pfc-current" d={line} />
          <path className="pfc-aim" d={aim} />
          <path className="pfc-base" d={`M0 ${base}H${width}`} />
          <circle className="pfc-current-dot" cx={(from + to) / 2} cy={y(shape.slices[at])} r="5.5" />
        </svg>
      ) : null}
      <p className="s-title pfc-wave-title">
        <b className="s-no">1</b>
        <b className="pfc-violet">插座电流</b>
        <span>
          {pickedOut ? '虚线：电压的形状' : (
            <>
              <em className={shape.amps > SOCKET ? 'is-bad' : undefined}>{amp(shape.amps)}</em> · 送出 {kw}&nbsp;kW · 像 {alike}%
            </>
          )}
        </span>
      </p>
    </div>
  )
}
