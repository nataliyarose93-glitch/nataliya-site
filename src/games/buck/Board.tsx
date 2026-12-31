import { useRef, useState } from 'react'
import { Face, type Mood } from '../how-smps-works/art'
import { ARMS, BOARD, dotSize, JOINTS, PINS, RETURNS, SPOT_AT, TILE, WIRES, type Point } from './board'
import type { Currents, Layout, Part, Spot } from './physics'

const SPOTS: Spot[] = ['in', 'out', 'low']
export const PART_NAMES: Record<Part, string> = { switch: '开关', coil: '线圈', valve: '单向阀' }
const SPOT_NAMES: Record<Spot, string> = { in: '靠电池的位置', out: '靠小船的位置', low: '下面的位置' }

const line = (points: Point[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')
const WIRE = WIRES.map(line).join('')
const FLOWS = Object.keys(ARMS) as (keyof Currents)[]
/** Between the dots of a current. */
const GAP = 14

export const volts = (v: number) => `${v.toFixed(1).replace('-', '−').replace(/^−0\.0$/, '0.0')}\u00a0V`

/** Drawn left to right; the lower spot turns it so that its left end points down. */
function PartSymbol({ part, closed, back }: { part: Part; closed: boolean; back: boolean }) {
  if (part === 'switch')
    return (
      <>
        <path d={closed ? 'M-34 0H34' : 'M-34 0H-13L11 -15M13 0H34'} />
        <circle cx="-13" cy="0" r="3.5" className="board-dot" />
        <circle cx="13" cy="0" r="3.5" className="board-dot" />
      </>
    )
  if (part === 'coil') return <path className="board-coil" d="M-34 0h12c0 -15 11 -15 11 0c0 -15 11 -15 11 0c0 -15 11 -15 11 0c0 -15 11 -15 11 0h12" />
  return (
    <>
      <path d="M-34 0H34" />
      <path className="board-arrow" transform={back ? 'scale(-1 1)' : undefined} d="M-9 -10v20l17 -10zM10 -11v22" />
    </>
  )
}

/** What the circuit does at one moment. */
export type Now = {
  on: boolean
  amps: Currents
  /** Moves the dots along, in dot spacings. */
  charge: number
  /** Voltage of the point in the middle, coil current, output. Left out where there is nothing sensible to read. */
  node?: number
  coil?: number
  out: number
}

type Props = {
  parts: Layout
  turned: boolean
  battery: string
  mood: Mood
  /** Undefined without power. */
  now?: Now
  hot?: boolean
  bang?: 'battery' | 'capacitor' | Spot
  locked?: Spot[]
  /** Without it the parts are only a drawing. */
  onSwap?: (a: Spot, b: Spot) => void
}

const No = ({ at: [x, y], n }: { at: Point; n: number }) => (
  <g className="board-no" transform={`translate(${x} ${y})`}>
    <circle r="8.5" />
    <text y="4.3" textAnchor="middle">{n}</text>
  </g>
)

/**
 * The circuit with the three parts on their spots, and the current where it runs at this moment. While the
 * player may swap them: tap one and then another, or drag one onto another. Geometry and connections come
 * from `board.ts`, which the tests compare with the netlist.
 */
export function Board({ parts, turned, battery, mood, now, hot, bang, locked = [], onSwap }: Props) {
  const [held, setHeld] = useState<Spot>()
  const [drag, setDrag] = useState<{ spot: Spot; from: Point; by: Point }>()
  const svg = useRef<SVGSVGElement>(null)
  const free = (s: Spot) => onSwap !== undefined && !locked.includes(s)
  const picked = held && free(held) ? held : undefined

  const pick = (s: Spot) => {
    if (!free(s)) return
    if (picked && picked !== s) {
      onSwap?.(picked, s)
      setHeld(undefined)
    } else setHeld(picked === s ? undefined : s)
  }

  const place = (e: React.PointerEvent): Point => {
    const box = svg.current!.getBoundingClientRect()
    const scale = Math.min(box.width / BOARD.width, box.height / BOARD.height)
    return [
      (e.clientX - box.left - (box.width - BOARD.width * scale) / 2) / scale,
      (e.clientY - box.top - (box.height - BOARD.height * scale) / 2) / scale,
    ]
  }
  const over = ([x, y]: Point) =>
    SPOTS.find((s) => Math.abs(x - SPOT_AT[s][0]) < TILE.width * 0.65 && Math.abs(y - SPOT_AT[s][1]) < TILE.height * 0.65)
  const moved = drag !== undefined && Math.hypot(...drag.by) > 10

  const drop = (e: React.PointerEvent) => {
    if (!drag) return
    const target = over(place(e))
    setDrag(undefined)
    if (!moved) return pick(drag.spot)
    setHeld(undefined)
    if (target && target !== drag.spot && free(target)) onSwap?.(drag.spot, target)
  }

  const coilAt = SPOTS.find((s) => parts[s] === 'coil')!
  const [coilX, coilY] = SPOT_AT[coilAt]
  // Keeps clear of the reading in the middle.
  const side = coilAt === 'in' ? -20 : 8
  const [nodeX, nodeY] = JOINTS[0]
  const [loadX] = PINS.load[0]
  const running = now ? FLOWS.filter((f) => Math.abs(now.amps[f]) > 0) : []
  return (
    <svg
      ref={svg}
      className={`board${now ? (now.on ? ' is-on' : ' is-off') : ''}${onSwap ? ' is-loose' : ''}`}
      viewBox={`0 0 ${BOARD.width} ${BOARD.height}`}
      role="group"
      aria-label="电池、开关、线圈、单向阀、电容和小船连成的电路"
    >
      <path className="board-wire" d={WIRE} />
      {now ? running.map((f) => {
        const amps = now.amps[f]
        const d = line(ARMS[f]) + (RETURNS[f] ? line(RETURNS[f]) : '')
        return (
          <g key={f} className={hot ? 'is-hot' : undefined}>
            <path className="board-lit" d={d} opacity={Math.min(1, Math.abs(amps) / 0.05)} />
            <path
              className="board-flow"
              d={d}
              strokeWidth={dotSize(amps)}
              strokeDashoffset={-Math.sign(amps) * (now.charge % 1) * GAP}
            />
          </g>
        )
      }) : null}
      {JOINTS.map(([x, y]) => (
        <circle key={`${x} ${y}`} className="board-joint" cx={x} cy={y} r="4.5" />
      ))}

      <g className="board-part">
        <rect x={PINS.battery[0][0] - 17} y={PINS.battery[0][1]} width="34" height={PINS.battery[1][1] - PINS.battery[0][1]} rx="6" />
        <path d={`M${PINS.capacitor[0][0] - 16} ${PINS.capacitor[0][1]}h32M${PINS.capacitor[1][0] - 16} ${PINS.capacitor[1][1]}h32`} strokeWidth="5" />
      </g>
      <text className="board-text" x={PINS.battery[0][0]} y={PINS.battery[0][1] + 19} textAnchor="middle">＋</text>
      <text className="board-text" x={PINS.battery[1][0]} y={PINS.battery[1][1] - 7} textAnchor="middle">−</text>
      <text className="board-text is-big" x={PINS.battery[0][0] + 23} y={137}>{battery}</text>
      <text className="board-text" x={PINS.capacitor[1][0] - 6} y={PINS.capacitor[1][1] + 24} textAnchor="end">电容</text>
      <g className={`board-load${now && mood !== 'sleepy' ? ' is-lit' : ''}`} transform={`translate(${loadX} ${(PINS.load[0][1] + PINS.load[1][1]) / 2})`}>
        <circle r="24" />
        <g transform="scale(0.72)">
          <Face mood={mood} x={0} y={-5} />
        </g>
      </g>
      <text className="board-text" x={loadX} y={BOARD.height - 5} textAnchor="middle">小船</text>

      <No at={[nodeX - 24, 13]} n={1} />
      <text className="board-text" x={nodeX - 12} y="17.5">中间点</text>
      {now?.node === undefined ? null : <text className="board-read" x={nodeX} y={nodeY - 23} textAnchor="middle">{volts(now.node)}</text>}
      <No at={[loadX - 30, 13]} n={3} />
      <text className="board-text" x={loadX - 18} y="17.5">输出</text>
      {now ? <text className="board-read is-out" x={loadX - 4} y={nodeY - 23} textAnchor="middle">{volts(now.out)}</text> : null}

      {SPOTS.map((s) => {
        const [x, y] = SPOT_AT[s]
        const part = parts[s]
        const [dx, dy] = moved && drag?.spot === s ? drag.by : [0, 0]
        const fixed = locked.includes(s)
        return (
          <g
            key={part}
            className={`board-tile${picked === s ? ' is-picked' : ''}${fixed ? ' is-fixed' : ''}${dx || dy ? ' is-moving' : ''}`}
            style={{ transform: `translate(${x + dx}px, ${y + dy}px)` }}
            {...(onSwap
              ? {
                  role: 'button',
                  tabIndex: free(s) ? 0 : -1,
                  'aria-disabled': !free(s),
                  'aria-pressed': picked === s,
                  'aria-label': `${PART_NAMES[part]}，在${SPOT_NAMES[s]}${fixed ? '，固定' : picked ? '，和它换位' : '，拿起'}`,
                }
              : { role: 'img', 'aria-label': `${PART_NAMES[part]}，在${SPOT_NAMES[s]}` })}
            data-spot={s}
            data-part={part}
            onPointerDown={(e) => {
              if (!free(s) || e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              setDrag({ spot: s, from: place(e), by: [0, 0] })
            }}
            onPointerMove={(e) => {
              if (drag?.spot !== s) return
              const [px, py] = place(e)
              setDrag({ ...drag, by: [px - drag.from[0], py - drag.from[1]] })
            }}
            onPointerUp={drop}
            onPointerCancel={() => setDrag(undefined)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return
              e.preventDefault()
              pick(s)
            }}
          >
            <rect x={-TILE.width / 2} y={-TILE.height / 2} width={TILE.width} height={TILE.height} rx="12" />
            <g className="board-symbol" transform={s === 'low' ? 'rotate(-90) scale(0.91)' : undefined}>
              <PartSymbol part={part} closed={now?.on === true} back={turned} />
            </g>
            <text
              className="board-name"
              x={s === 'low' ? TILE.width / 2 + 7 : 0}
              y={s === 'low' ? 5 : 25}
              textAnchor={s === 'low' ? 'start' : 'middle'}
            >
              {PART_NAMES[part]}
            </text>
          </g>
        )
      })}
      {/* On top of the tile, and beside the lower one, where the name is. */}
      <No at={coilAt === 'low' ? [coilX + 48, coilY - 17] : [coilX + side - 28, 13]} n={2} />
      {now?.coil === undefined ? null : (
        <text className="board-read" x={coilAt === 'low' ? coilX + 41 : coilX + side - 15} y={coilAt === 'low' ? coilY + 26 : 18.5}>
          {now.coil.toFixed(1)} A {now.coil < 0.02 ? '' : now.on || hot ? '↗' : '↘'}
        </text>
      )}
      {bang ? <Bang at={bang === 'battery' ? [PINS.battery[0][0], 96] : bang === 'capacitor' ? [PINS.capacitor[0][0], 130] : SPOT_AT[bang]} /> : null}
    </svg>
  )
}

const Bang = ({ at: [x, y] }: { at: Point }) => (
  <path
    className="board-bang"
    d={`M${x} ${y - 30}l7 17 17 -9 -8 17 18 7 -18 6 8 17 -17 -8 -7 17 -7 -17 -17 8 8 -17 -18 -6 18 -7 -8 -17 17 9z`}
  />
)
