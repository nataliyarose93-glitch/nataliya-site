import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Brief, type Change } from '../kit/Brief'
import { Dock, Stage, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { useKept, useSim, useSize } from '../kit/hooks'
import { Meter } from '../kit/Meter'
import { Slider } from '../kit/Slider'
import { useDrawing } from '../kit/useDrawing'
import { useHandOver } from '../kit/useHandOver'
import { Ant, Area, Hole, Part, Peaks, Person, Spark, Wall } from './art'
import { check, fits, startOf, type Setup, type Task } from './boards'
import { BOARD, line, NEED, SLOT_COUNTS, SPARE, upTo, type Point, type Report } from './physics'

const GRID = 0.5
const SPARK_SPEED = 7
const ANT_SPEED = 5
/** How long a layout stays in sight after the last traveller stops. */
const LOOK = 1.1

type Look = {
  /** The first step asks before it cuts the slot. */
  asks?: boolean
  /** Both ways stay hidden until the player commits, next to what has changed. */
  hidden?: { changes: Change[]; tip: string }[]
}
type Props = RoundProps & Look & { tasks: Task[] }
const mm = (v: number) => v.toFixed(1)
const snap = (v: number) => Math.round(v / GRID) * GRID

function remembered(task: Task, step: number, kept: Map<string, number>): Setup {
  const start = startOf(task)
  const get = (key: string, otherwise: number) => kept.get(`${step} ${key}`) ?? otherwise
  const place = (id: string, [x, y]: Point): Point => [get(`${id} x`, x), get(`${id} y`, y)]
  return {
    at: Object.fromEntries(Object.entries(start.at).map(([id, p]) => [id, place(id, p)])),
    slot: { at: place('slot', start.slot.at), width: get('width', start.slot.width) },
  }
}

const DEADLY = '市电就到了人会碰的 48 V 这边，碰到就可能丧命。'

function failureOf(task: Task, setup: Setup, { air, surface, verdict }: Report) {
  if (verdict === 'cut') return { title: '槽铣到铜了', hint: '槽离铜太近，铣刀会切断走线，断口还会翘起来。本例里，槽的四周离铜至少留 0.5 mm。' }
  const viaScrew = (free?: number[]) => (free ? '它踩着螺丝跳，螺丝占的那一段不算距离。把螺丝也挪开。' : '')
  if (verdict === 'spark') {
    const why = viaScrew(air.free) || '火花从槽上面直接飞过去，槽拦不住它，只能把芯片移远。'
    return { title: '火花跳过来了', hint: `空气里最短才 ${mm(air.length)} mm，本例里火花能跳 ${mm(task.needAir)} mm。${DEADLY}${why}` }
  }
  const why =
    setup.slot.width < SLOT_COUNTS - 1e-9
      ? '本例里，槽不到 1 mm 宽就不算数。脏东西一堵，蚂蚁就跨过去了。'
      : surface.points.length > 2 && !surface.free
        ? '它从槽的一头绕过去了，让槽的两头都伸得够远。'
        : viaScrew(surface.free) || '槽没有挡在它的路上。'
  return { title: '漏电沿着板面爬过来了', hint: `沿表面最短才 ${mm(surface.length)} mm，本例要 8 mm。受潮积灰的板面会慢慢烧出导电的黑线，${DEADLY}${why}` }
}

const SLIM = {
  air: '火花差一点就碰到了。做板子有误差，要留余量：空气里再多留 0.5 mm。',
  surface: '蚂蚁差一点就爬到了。做板子有误差，要留余量：表面上再多留 0.5 mm。',
  slot: '本例的槽至少要 1 mm，现在刚好，铣窄一点点就不算数了。开到 1.2 mm 以上。',
}

function Board({ task, step, last, asks, hidden, kept, live, win, nextStep, fail }: RoundProps & Look & { task: Task; last: boolean }) {
  const asking = asks && step === 0
  const [picked, setPicked] = useKept(kept, 'picked', asking ? 0 : 1)
  const [cut, setCut] = useKept(kept, 'cut', asking ? 0 : 1)
  const opening = useDrawing(live && picked > 0 && !cut, 0, 1, 2, () => setCut(1))
  const [setup, setSetup] = useState(() => remembered(task, step, kept))
  /** Set once the travellers have run on this very layout. */
  const [ran, setRan] = useState(() => kept.get(`${step} ran`) === 1)
  const [running, setRunning] = useState(false)
  const [runs, setRuns] = useState(0)
  /** Somebody who loses this board twice sees both ways while moving things. */
  const [helped] = useState(() => (kept.get(`${step} lost`) ?? 0) >= 2)
  const [message, setMessage] = useState('')
  const [box, { width, height }] = useSize<HTMLDivElement>()
  const group = useRef<SVGGElement>(null)
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null)
  /** Until the slot has opened there is nothing to set. */
  const locked = !cut || running
  const open = cut || (opening ?? 0)
  const report = check(task, cut ? setup : { ...setup, slot: { ...setup.slot, width: setup.slot.width * open } })
  const dock = useHandOver(`${picked} ${cut}`)
  const { air, surface, verdict } = report

  const keep = (key: string, value: number) => kept.set(`${step} ${key}`, value)

  const s = useSim(running && live, () => ({ run: 1, time: 0, spark: 0, ant: 0, wait: 0, over: false }), (s, dt) => {
    if (s.run !== runs) Object.assign(s, { run: runs, time: 0, spark: 0, ant: 0, wait: 0, over: false })
    // A slow device can tick again before React redraws. A run still ends once.
    if (s.over) return
    s.time += dt
    const goalOf = (length: number, power: number) => (verdict === 'cut' ? 0 : Math.min(length, power))
    s.spark = Math.min(goalOf(air.length, task.needAir), s.spark + dt * SPARK_SPEED)
    s.ant = Math.min(goalOf(surface.length, NEED.surface), s.ant + dt * ANT_SPEED)
    const arrived = verdict === 'cut' || (verdict === 'spark' && s.spark >= air.length - 1e-6) || (verdict === 'ant' && s.ant >= surface.length - 1e-6)
    const spent = s.spark >= task.needAir - 1e-6 && s.ant >= NEED.surface - 1e-6
    if (!arrived && !spent) return
    s.wait += dt
    if (s.wait < LOOK) return
    s.over = true
    keep('ran', 1)
    if (arrived) {
      keep('lost', (kept.get(`${step} lost`) ?? 0) + 1)
      return fail(failureOf(task, setup, report))
    }
    setRunning(false)
    setRan(true)
    if (verdict === 'slim') return setMessage(SLIM[report.slimIn!])
    if (!last) return nextStep()
    win(`空气 ${mm(air.length)} mm，表面 ${mm(surface.length)} mm，都比要求多留了一截。`)
  })

  const change = (next: Setup) => {
    setSetup(next)
    setRan(false)
    setMessage('')
    keep('ran', 0)
  }
  const move = (id: string, [x, y]: Point) => {
    const from = id === 'slot' ? setup.slot.at : setup.at[id]
    // Along one side at a time if both together do not fit, so that a part slides along an obstacle.
    const to = ([[x, y], [x, from[1]], [from[0], y]] as Point[]).find((p) => fits(task, setup, id, p))
    if (!to || (to[0] === from[0] && to[1] === from[1])) return
    keep(`${id} x`, to[0])
    keep(`${id} y`, to[1])
    change(id === 'slot' ? { ...setup, slot: { ...setup.slot, at: to } } : { ...setup, at: { ...setup.at, [id]: to } })
  }
  const run = () => {
    if (locked) return
    setMessage('')
    setRuns(runs + 1)
    setRunning(true)
  }

  const small = width < 560
  const scale = Math.max(1, Math.min((height - (small ? 30 : 12)) / BOARD.height, (width - 8) / BOARD.width))
  const left = (width - BOARD.width * scale) / 2
  const top = small ? height - BOARD.height * scale - 4 : 6
  const text = 13 / scale
  const point = (e: PointerEvent): Point => {
    const r = group.current!.ownerSVGElement!.getBoundingClientRect()
    return [(e.clientX - r.left - left) / scale, (e.clientY - r.top - top) / scale]
  }
  const handles = (id: string, name: string, at: Point, main: boolean) => ({
    role: 'button',
    tabIndex: locked ? -1 : 0,
    'data-main-control': main || undefined,
    'data-part': id,
    'aria-label': `${name}，横 ${at[0]}，竖 ${at[1]}，用方向键移动，回车放它们跑`,
    className: 'ss-part',
    onPointerDown: (e: PointerEvent<SVGGElement>) => {
      if (locked || e.button !== 0) return
      const p = point(e)
      drag.current = { id, dx: at[0] - p[0], dy: at[1] - p[1] }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove: (e: PointerEvent<SVGGElement>) => {
      const d = drag.current
      if (!d || d.id !== id || locked) return
      const p = point(e)
      move(id, [snap(p[0] + d.dx), snap(p[1] + d.dy)])
    },
    onLostPointerCapture: () => {
      drag.current = null
    },
    onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
      if (locked) return
      const by = { ArrowLeft: [-GRID, 0], ArrowRight: [GRID, 0], ArrowUp: [0, -GRID], ArrowDown: [0, GRID] }[e.key]
      if (by) move(id, [at[0] + by[0], at[1] + by[1]])
      else if (e.key === 'Enter' || e.key === ' ') run()
      else return
      e.preventDefault()
    },
  })

  const seen = !hidden || ran || running || helped
  const showPaths = seen && !running
  const crossed = (running || !live) && (verdict === 'spark' ? s.spark >= air.length - 1e-6 : verdict === 'ant' && s.ant >= surface.length - 1e-6)
  const slot = { x: setup.slot.at[0], y: setup.slot.at[1], width: setup.slot.width * open, length: task.slot.length }
  const movable = task.pieces.filter((p) => p.roam)
  const sparkWay = upTo(air, running ? s.spark : Math.min(air.length, task.needAir))
  const antWay = upTo(surface, running ? s.ant : Math.min(surface.length, NEED.surface))
  const px = (p: Point): Point => [left + p[0] * scale, top + p[1] * scale]
  const travellers = (running || showPaths) && verdict !== 'cut'
  const heading = (() => {
    const from = antWay[antWay.length - 2]
    const to = antWay[antWay.length - 1]
    return from && to ? (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI : 0
  })()
  // Where both take the same way, they walk side by side.
  const aside = Math.sign(Math.cos((heading * Math.PI) / 180)) || 1
  const antAt = antWay.length ? px(antWay[antWay.length - 1]) : [0, 0]
  const sparkAt = sparkWay.length ? px(sparkWay[sparkWay.length - 1]) : [0, 0]
  const shownAir = running ? Math.min(s.spark, air.length) : air.length
  const shownSurface = running ? Math.min(s.ant, surface.length) : surface.length
  const highland = task.needAir > NEED.air

  return (
    <>
      <Stage wide>
        <div className="ss-stage">
          <div className="g-scope ss-scope" ref={box}>
            {width > 0 ? (
              <svg width={width} height={height}>
                {highland ? <Peaks width={width} height={height} /> : null}
                {left > 120 ? (
                  <>
                    <Wall x={Math.min(56, left / 2 - 14)} y={height * 0.42} to={left + 4} />
                    <Person x={width - Math.min(48, left / 2 - 26)} y={height * 0.36} from={left + BOARD.width * scale - 4} mood={crossed ? 'back' : !live ? 'happy' : 'calm'} />
                  </>
                ) : null}
                {small ? (
                  <g className="ss-legend">
                    <text x="8" y="19" className="is-hot">接着市电</text>
                    <text x={width / 2} y="19" textAnchor="middle">
                      {highland ? '海拔 4000 m · ' : ''}一格 1 mm
                    </text>
                    <text x={width - 8} y="19" textAnchor="end" className="is-safe">人会碰到</text>
                  </g>
                ) : null}
                <g ref={group} transform={`translate(${left} ${top}) scale(${scale})`}>
                  <rect className="ss-board" width={BOARD.width} height={BOARD.height} rx="0.8" />
                  <path className="ss-grid" d={`${Array.from({ length: BOARD.width - 1 }, (_, i) => `M${i + 1} 0V${BOARD.height}`).join('')}${Array.from({ length: BOARD.height - 1 }, (_, i) => `M0 ${i + 1}H${BOARD.width}`).join('')}`} />
                  {task.fixed.map((f) => <Area key={f.rect.join()} fixed={f} live={crossed} text={text * 1.1} />)}
                  {task.pieces.filter((p) => !p.roam).map((p) => (
                    <g key={p.id} transform={`translate(${p.at.join(' ')})`} pointerEvents="none">
                      <Part piece={p} live={crossed} text={text} />
                    </g>
                  ))}
                  {open ? (
                    <g {...handles('slot', '槽', [slot.x, slot.y], true)}>
                      <rect className="ss-focus" x={slot.x - Math.max(slot.width / 2 + 0.6, 22 / scale)} y={slot.y - slot.length / 2 - 0.4} width={2 * Math.max(slot.width / 2 + 0.6, 22 / scale)} height={slot.length + 0.8} rx="0.8" />
                      <Hole slot={slot} bad={verdict === 'cut' && running} />
                    </g>
                  ) : null}
                  {movable.map((p) => {
                    const at = setup.at[p.id]
                    const [w, h] = [p.body[0] + 0.6, p.body[1] + 0.6]
                    return (
                      <g key={p.id} {...handles(p.id, p.name, at, false)} transform={`translate(${at.join(' ')})`}>
                        <rect className="ss-focus" x={-w / 2} y={-h / 2} width={w} height={h} rx="0.8" />
                        <Part piece={p} live={crossed} text={text} />
                      </g>
                    )
                  })}
                  {/* The cut goes through whatever lies over it, and stays easy to grab there. */}
                  {open ? <path className="ss-cut" d={`M${slot.x} ${slot.y - slot.length / 2}V${slot.y + slot.length / 2}`} /> : null}
                  {showPaths && verdict !== 'cut' ? (
                    <>
                      <path className="ss-way is-rest" d={line(surface.points)} />
                      <path className="ss-way is-rest is-air" d={line(air.points)} />
                    </>
                  ) : null}
                  {travellers ? (
                    <>
                      <path className="ss-way" d={line(antWay)} />
                      <path className="ss-way is-air" d={line(sparkWay)} />
                    </>
                  ) : null}
                </g>
                {travellers ? (
                  <g pointerEvents="none">
                    <g transform={`translate(${antAt[0]} ${antAt[1]}) rotate(${heading}) translate(0 ${9 * aside})`}>
                      <Ant step={s.time} tired={!running || s.ant >= NEED.surface - 1e-6} />
                    </g>
                    <g transform={`translate(${sparkAt[0]} ${sparkAt[1]}) rotate(${heading}) translate(0 ${-9 * aside}) rotate(${-heading})`}>
                      <Spark time={s.time} tired={!running || s.spark >= task.needAir - 1e-6} />
                    </g>
                  </g>
                ) : null}
              </svg>
            ) : null}
            {small ? null : <span className="ss-tag">{highland ? <>海拔 4000 m<br /></> : null}一格 1 mm</span>}
          </div>
          <div className="ss-meters">
            <div>
              <svg width="34" height="34" viewBox="-17 -17 34 34" aria-hidden="true"><Spark time={0} tired={false} /></svg>
              <Meter label="走空气" value={seen ? shownAir : 0} max={14} text={seen ? `${mm(shownAir)} mm` : '？'} goal={[task.needAir + SPARE, 14]} goalText={`本例要 ${task.needAir}，多留 ${SPARE}`} />
              <small>顶住瞬间的高压，像雷击</small>
            </div>
            <div>
              <svg width="34" height="34" viewBox="-19 -17 38 34" aria-hidden="true"><Ant step={0} tired={false} /></svg>
              <Meter label="走表面" value={seen ? shownSurface : 0} max={14} text={seen ? `${mm(shownSurface)} mm` : '？'} goal={[NEED.surface + SPARE, 14]} goalText={`本例要 ${NEED.surface}，多留 ${SPARE}`} />
              <small>长年顶住约 400 V</small>
            </div>
          </div>
        </div>
        <p className="pfc-note ss-note">
          <em className="hazard-tag">高压 · 碰到会致命</em>
          <span>红的连着市电，蓝的人会碰到。蓝的不是零线</span>
        </p>
      </Stage>
      <Dock>
        <div ref={dock} tabIndex={-1} className="pfc-rows">
          {picked === 0 ? (
            <Guess question="中间开一条槽，哪条路会变长？" options={[{ id: '1', text: '走空气' }, { id: '2', text: '走表面' }, { id: '3', text: '两条都' }]} onPick={(id) => setPicked(Number(id))} />
          ) : (
            <>
              {hidden && !message ? (
                <div className="pfc-plan">
                  {hidden[step].changes.length ? <Brief changes={hidden[step].changes} /> : null}
                  <p className="pfc-tip">{hidden[step].tip}</p>
                </div>
              ) : message ? (
                <p className="pfc-tip is-why ss-now" role="status">{message}</p>
              ) : !cut ? (
                <p className="pfc-tip">槽正在开。看蚂蚁和火花的路，哪条变了。</p>
              ) : asking ? (
                <Verdicts items={[{ no: 2, right: picked === 2, what: '只有走表面的变长', why: '火花从槽上面直接飞过去，蚂蚁得绕过槽的一头。拖动白色的槽，让它绕得够远。' }]} />
              ) : (
                <p className="pfc-tip">槽拦不住火花，要把芯片挪远。芯片和白色的槽都能拖动，也可以用方向键。</p>
              )}
              <div className="g-dock-row">
                {task.slot.choose ? (
                  <Slider
                    label="开槽宽度"
                    unit="mm"
                    value={setup.slot.width}
                    onChange={(v) => {
                      keep('width', v)
                      change({ ...setup, slot: { ...setup.slot, width: v } })
                    }}
                    min={0.4}
                    max={4}
                    step={0.2}
                    format={mm}
                    disabled={locked}
                    compact
                  />
                ) : null}
                <button type="button" className="g-btn" onClick={run} disabled={locked}>
                  放它们跑
                </button>
              </div>
            </>
          )}
        </div>
      </Dock>
    </>
  )
}

export const BoardRound = ({ tasks, ...round }: Props) => (
  <Board key={round.step} {...round} task={tasks[round.step]} last={round.step === tasks.length - 1} />
)
