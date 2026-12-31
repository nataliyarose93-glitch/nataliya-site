import type { ReactNode } from 'react'
import type { Lane } from '../kit/Scope'
import { MOST_AMPS, MOST_VOLTS, FULL_AMPS, type Film } from './physics'

/** Far below a pixel. */
export const TINY = 1e-9

export type Point = [number, number]
/** The three waveforms, each cut where the colour changes. */
export type Lines = {
  store: Point[][]
  release: Point[][]
  empty: Point[][]
  /** Across the switch: next to nothing while it is closed, and what it holds back while it is open. */
  closed: Point[][]
  open: Point[][]
  output: Point[][]
}
export type Ghost = { film: Film; name: string }
export type Band = { from: number; to: number }

/** What the screen shows of a film. The rest stays hidden. */
export function linesOf(film: Film, until = Infinity): Lines {
  const { bus, reflected, spike } = film
  const parts = film.parts.filter((p) => p.from < until - TINY)
  const of = (state: string) => parts.filter((p) => p.state === state)
  const ramp = (state: string) => of(state).map((p): Point[] => [[p.from, p.amps[0]], [p.to, p.amps[1]]])
  const last = film.parts[film.parts.length - 1].to
  return {
    store: ramp('store'),
    release: ramp('release'),
    empty: ramp('empty'),
    closed: of('store').map((p): Point[] => [[p.from, 0], [p.to, 0]]),
    open: of('release').map((p): Point[] => {
      const next = film.parts[film.parts.indexOf(p) + 1]
      const top = bus + reflected
      const peak: Point[] = spike ? [[p.from, top + spike.volts], [p.from + spike.seconds, top + spike.volts], [p.from + spike.seconds, top]] : [[p.from, top]]
      return [
        [p.from, 0], ...peak, [p.to, top],
        ...(next?.state === 'empty' ? [[p.to, bus], [next.to, bus]] as Point[] : []),
        ...((next?.state === 'empty' ? next.to : p.to) < last ? [[next?.state === 'empty' ? next.to : p.to, 0]] as Point[] : []),
      ]
    }),
    output: film.output.slice(0, parts.length),
  }
}

type Options = {
  span: number
  /** Top of the last lane. */
  ceiling: number
  limits?: boolean
  band?: Band
  ghost?: Ghost
  bursts?: boolean
}

const AMPS = 0.78
const VOLTS = 860

export function lanesOf(l: Lines, { span, ceiling, limits, band, ghost, bursts }: Options): Lane[] {
  const old = ghost && linesOf(ghost.film)
  const dashed = (lines: Point[][] | undefined) => (lines ? [{ tone: 'guide' as const, lines, dashed: true }] : [])
  const line = (px: (t: number) => number, y: number, name: string, text?: ReactNode, below?: boolean) => (
    <>
      <path className={`fy-limit is-${name}`} d={`M${px(0)} ${y}H${px(span)}`} />
      {text ? <text className={`s-text fy-name is-${name}`} x={px(span) - 4} y={below ? y + 13 : y - 4} textAnchor="end">{text}</text> : null}
    </>
  )
  return [
    {
      id: 'core',
      no: 1,
      title: '磁芯里的电流',
      share: 1.35,
      y: [0, AMPS],
      traces: [
        { tone: 'on', lines: l.store, fill: 0 },
        { tone: 'off', lines: l.release, fill: 0 },
        { tone: 'guide', lines: l.empty },
        ...dashed(old && [...old.store, ...old.release, ...old.empty]),
      ],
      draw: (px, py) => (
        <>
          {limits ? line(px, py(MOST_AMPS), 'amps', `本例最高 ${MOST_AMPS} A，${FULL_AMPS} A 就存满`, true) : null}
          {line(px, py(FULL_AMPS), 'full', limits ? null : `${FULL_AMPS} A 就存满`, true)}
          {bursts ? <path className="fy-rush" d={`M${px(l.store.at(-1)!.at(-1)![0])} ${py(FULL_AMPS)}q5 -4 7 -40`} /> : null}
        </>
      ),
    },
    {
      id: 'switch',
      no: 2,
      title: '开关扛的电压',
      share: 1.3,
      y: [0, VOLTS],
      traces: [
        { tone: 'on', lines: l.closed },
        { tone: 'off', lines: l.open, fill: 0 },
        ...dashed(old?.open),
      ],
      draw: (px, py) => (limits ? line(px, py(MOST_VOLTS), 'volts', `本例 ${MOST_VOLTS} V`) : null),
    },
    {
      id: 'output',
      no: 3,
      title: '输出电压',
      share: 1.1,
      y: [0, ceiling],
      bands: band ? [band] : undefined,
      traces: [{ tone: 'guide', lines: [[[0, 0], [span, 0]]] }, ...dashed(old?.output)],
      draw: (px, py) => (
        <path className="fy-output" d={l.output.map((p) => p.map(([t, v], i) => `${i ? 'L' : 'M'}${px(t).toFixed(1)} ${py(v).toFixed(1)}`).join('')).join('')} />
      ),
    },
  ]
}
