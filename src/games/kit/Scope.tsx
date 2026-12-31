import { memo, useId, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { useSize } from './hooks'
import type { Playhead } from './usePlayhead'
import './see.css'

/** `on` and `off` are the two states of a switch, `heat` is what it costs, `guide` is for comparison. */
export type Tone = 'on' | 'off' | 'heat' | 'guide'
type Point = [number, number]

export type Lane = {
  id: string
  /** Same number as on the part of the drawing that causes this waveform. */
  no: number
  title: ReactNode
  /** Cause and effect in numbers, such as 接通 2.8 µs → 升 1.6 A. */
  note?: ReactNode
  /** Share of the height. */
  share: number
  y: [number, number]
  bands?: { from: number; to: number }[]
  /** Each trace is a set of separate lines. `fill` closes them down to that value. */
  traces: { tone: Tone; lines: Point[][]; fill?: number; dashed?: boolean }[]
  /** Extra SVG in pixels. */
  draw?: (px: (t: number) => number, py: (v: number) => number) => ReactNode
}

type Props = {
  span: number
  lanes: Lane[]
  /** Tinted through every lane, so that things that happen together are seen together. */
  columns: { from: number; to: number }[]
  /** Read out instead of the drawing. */
  summary: string
  /** Without a playhead the screen is a still picture. */
  playhead?: Playhead
  /** The moment to show when the round itself moves it, such as while the player works the switch. */
  at?: number
  flag?: { text: string; tone: Tone }
  /** A dot on a lane at the playhead, and where the stretch it is on began: so long, so high. */
  dot?: { lane: string; value: number; since?: { at: number; value: number } }
  /** The stretch around the playhead, lit up in every lane. */
  lit?: { from: number; to: number }
  /** Something that has just happened on a lane. `age` runs from 0 to 1. */
  pulse?: { lane: string; at: number; age: number }
  foot?: string
  faded?: boolean
  /** Extra SVG in pixels that moves by itself, over the waveforms. Use `draw` of a lane for what stands still. */
  overlay?: (px: (t: number) => number, py: (lane: string, v: number) => number) => ReactNode
}

const SIDE = 12
const FLAG = 24
const HEAD = 21
const FOOT = 20

function layout(lanes: Lane[], height: number, foot: number) {
  const room = height - FLAG - foot - HEAD * lanes.length
  const total = lanes.reduce((sum, l) => sum + l.share, 0)
  let top = FLAG
  return lanes.map((lane) => {
    const from = top + HEAD
    const to = from + (room * lane.share) / total
    top = to
    return { lane, from, to }
  })
}
const scale = ({ lane, from, to }: ReturnType<typeof layout>[number]) => (v: number) =>
  to - 4 - ((v - lane.y[0]) / (lane.y[1] - lane.y[0])) * (to - from - 8)

type StillProps = Pick<Props, 'span' | 'lanes' | 'columns'> & { width: number; height: number; under: number }

/** Everything but the playhead. Redrawn only when a setting changes, not on every frame. */
const Still = memo(function Still({ span, lanes, columns, width, height, under }: StillProps) {
  const id = useId()
  const px = (t: number) => SIDE + (t / span) * (width - 2 * SIDE)
  return (
    <>
      {columns.map((c) => (
        <rect key={c.from} className="s-column" x={px(c.from)} width={px(c.to) - px(c.from)} y={FLAG} height={height - FLAG - under} />
      ))}
      {layout(lanes, height, under).map((row) => {
        const py = scale(row)
        const path = (line: Point[]) => line.map(([t, v], i) => `${i ? 'L' : 'M'}${px(t).toFixed(1)} ${py(v).toFixed(1)}`).join('')
        return (
          <g key={row.lane.id} clipPath={`url(#${id}-${row.lane.id})`}>
            <clipPath id={`${id}-${row.lane.id}`}>
              <rect x={0} width={width} y={row.from} height={row.to - row.from} />
            </clipPath>
            {row.lane.bands?.map((b) => (
              <rect key={b.from} className="g-band is-goal" x={SIDE} width={width - 2 * SIDE} y={py(b.to)} height={py(b.from) - py(b.to)} />
            ))}
            {row.lane.traces.map((t, i) => (
              <g key={i} className={`s-trace is-${t.tone}${t.dashed ? ' is-dashed' : ''}`}>
                {t.fill === undefined ? null : (
                  <path
                    className="s-fill"
                    d={t.lines.map((l) => `${path(l)}V${py(t.fill!).toFixed(1)}H${px(l[0][0]).toFixed(1)}Z`).join('')}
                  />
                )}
                <path className="s-line" d={t.lines.map(path).join('')} />
              </g>
            ))}
            {row.lane.draw?.(px, py)}
          </g>
        )
      })}
    </>
  )
})

/**
 * Waveforms under each other on one time axis, with a playhead the drawing beside them follows. Hold the
 * screen to stop at a moment, or focus it and use the arrow keys and Space.
 */
export function Scope({ span, lanes, columns, summary, playhead, at = playhead?.at, flag, dot, lit, pulse, foot, faded, overlay }: Props) {
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  /** Without a line below, the waveforms get its place. */
  const under = foot ? FOOT : 4
  const rows = layout(lanes, height, under)
  const inner = width - 2 * SIDE
  const px = (t: number) => SIDE + (t / span) * inner
  const x = at === undefined ? 0 : px(at)
  const dotRow = rows.find((r) => r.lane.id === dot?.lane)
  /** Past the end of its lane the dot waits at the edge, so it never lands on another waveform. */
  const dotY = (v: number) => (dotRow ? Math.max(dotRow.from + 4, Math.min(dotRow.to - 4, scale(dotRow)(v))) : 0)
  const pulseRow = rows.find((r) => r.lane.id === pulse?.lane)

  const seek = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    playhead?.hold(((e.clientX - box.left - SIDE) / inner) * span)
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (!playhead) return
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    if (by) playhead.nudge((by * span) / 100)
    else if (e.key === ' ') playhead.toggle()
    else return
    e.preventDefault()
  }

  return (
    <div
      ref={ref}
      className={`g-panel s-scope${faded ? ' is-faded' : ''}`}
      {...(playhead
        ? {
            role: 'slider',
            tabIndex: 0,
            'aria-label': '波形上的时刻',
            'aria-valuemin': 0,
            'aria-valuemax': 100,
            'aria-valuenow': Math.round((playhead.at / span) * 100),
            'aria-valuetext': summary,
            onKeyDown,
            onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
              if (e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              seek(e)
            },
            onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e)
            },
            onPointerUp: playhead.release,
            onPointerCancel: playhead.release,
          }
        : { role: 'img', 'aria-label': summary })}
    >
      {width > 0 ? (
        <>
          <svg width={width} height={height} aria-hidden="true">
            <Still span={span} lanes={lanes} columns={columns} width={width} height={height} under={under} />
            {at !== undefined && lit ? (
              <rect className={`s-column is-lit is-${flag?.tone}`} x={px(lit.from)} width={px(lit.to) - px(lit.from)} y={FLAG} height={height - FLAG - under} />
            ) : null}
            {at !== undefined && pulse && pulseRow ? (
              <circle className="s-pulse" cx={px(pulse.at)} cy={(pulseRow.from + pulseRow.to) / 2} r={8 + 12 * pulse.age} opacity={1 - pulse.age} />
            ) : null}
            {at !== undefined && dot?.since && dotRow ? (
              <path
                className={`s-steps is-${flag?.tone}`}
                d={`M${px(dot.since.at)} ${dotY(dot.since.value)}H${x}V${dotY(dot.value)}`}
              />
            ) : null}
            {at !== undefined && flag ? (
              <g className={`s-head is-${flag.tone}`} transform={`translate(${x.toFixed(1)} 0)`}>
                <path d={`M0 ${FLAG - 4}V${height - under}`} />
                {dot && dotRow ? <circle cy={dotY(dot.value)} r="6.5" /> : null}
                <g transform={`translate(${Math.max(20 - x, Math.min(width - 20 - x, 0)).toFixed(1)} 0)`}>
                  <rect x="-17" y="2" width="34" height="19" rx="9.5" />
                  <text y="16.5" textAnchor="middle">{flag.text}</text>
                </g>
              </g>
            ) : null}
            {overlay?.(px, (lane, v) => scale(rows.find((r) => r.lane.id === lane)!)(v))}
          </svg>
          {rows.map(({ lane, from }) => (
            <p key={lane.id} className="s-title" style={{ top: from - HEAD }}>
              <b className="s-no">{lane.no}</b>
              {lane.title}
              {lane.note ? <span>{lane.note}</span> : null}
            </p>
          ))}
          {foot ? <small className="s-foot">{foot}</small> : null}
        </>
      ) : null}
    </div>
  )
}
