import { useRef, useState } from 'react'
import { ARMS, BOARD, JOINTS, PINS, RETURN, SPOT_AT, TILE, WIRES, type Point } from './board'
import type { Flow, Layout, Part, Spot } from './physics'

const SPOTS: Spot[] = ['in', 'out', 'low']
export const PART_NAMES: Record<Part, string> = { switch: '开关', coil: '线圈', valve: '单向阀' }
const SPOT_NAMES: Record<Spot, string> = { in: '靠电池的位置', out: '靠小船的位置', low: '下面的位置' }

const line = (points: Point[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')
const WIRE = WIRES.map(line).join('')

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

type Props = {
  parts: Layout
  turned: boolean
  closed: boolean
  flow?: Flow
  hot?: boolean
  bang?: 'battery' | Spot
  locked?: Spot[]
  busy: boolean
  battery: string
  onSwap: (a: Spot, b: Spot) => void
}

/**
 * The three parts on their spots. Tap one and then another, or drag one onto another, and they swap.
 * Geometry and connections come from `board.ts`, which the tests compare with the netlist.
 */
export function Board({ parts, turned, closed, flow, hot, bang, locked = [], busy, battery, onSwap }: Props) {
  const [held, setHeld] = useState<Spot>()
  const [drag, setDrag] = useState<{ spot: Spot; from: Point; by: Point }>()
  const svg = useRef<SVGSVGElement>(null)
  const free = (s: Spot) => !busy && !locked.includes(s)
  const picked = held && free(held) ? held : undefined

  const pick = (s: Spot) => {
    if (!free(s)) return
    if (picked && picked !== s) {
      onSwap(picked, s)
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
    if (target && target !== drag.spot && free(target)) onSwap(drag.spot, target)
  }

  const arms = SPOTS.filter((s) => flow?.[s])
  return (
    <svg ref={svg} className="board" viewBox={`0 0 ${BOARD.width} ${BOARD.height}`} role="group" aria-label="电池、三个零件和小船连成的电路">
      <path className="board-wire" d={WIRE} />
      {arms.map((s) => (
        <path key={s} className={`board-flow${flow![s] === -1 ? ' is-back' : ''}${hot ? ' is-hot' : ''}`} d={line(ARMS[s])} />
      ))}
      {flow?.in ? <path className={`board-flow${hot ? ' is-hot' : ''}`} d={line(RETURN)} /> : null}
      {JOINTS.map(([x, y]) => (
        <circle key={`${x} ${y}`} className="board-joint" cx={x} cy={y} r="4.5" />
      ))}

      <g className="board-part">
        <rect x={PINS.battery[0][0] - 17} y={PINS.battery[0][1]} width="34" height={PINS.battery[1][1] - PINS.battery[0][1]} rx="6" />
        <path d={`M${PINS.capacitor[0][0] - 16} ${PINS.capacitor[0][1]}h32M${PINS.capacitor[1][0] - 16} ${PINS.capacitor[1][1]}h32`} strokeWidth="5" />
        <circle cx={PINS.load[0][0]} cy={(PINS.load[0][1] + PINS.load[1][1]) / 2} r="20" />
      </g>
      <text className="board-text" x={PINS.battery[0][0]} y={PINS.battery[0][1] + 19} textAnchor="middle">＋</text>
      <text className="board-text" x={PINS.battery[1][0]} y={PINS.battery[1][1] - 7} textAnchor="middle">−</text>
      <text className="board-text" x={PINS.battery[0][0] + 24} y={135}>{battery}</text>
      <text className="board-text" x={PINS.capacitor[1][0] - 4} y={PINS.capacitor[1][1] + 24} textAnchor="end">电容</text>
      <text className="board-text" x={PINS.load[0][0]} y={136} textAnchor="middle">小船</text>

      {SPOTS.map((s) => {
        const [x, y] = SPOT_AT[s]
        const part = parts[s]
        const [dx, dy] = moved && drag?.spot === s ? drag.by : [0, 0]
        const fixed = locked.includes(s)
        return (
          <g
            key={part}
            className={`board-tile${picked === s ? ' is-picked' : ''}${fixed ? ' is-fixed' : ''}${busy ? ' is-busy' : ''}${dx || dy ? ' is-moving' : ''}`}
            style={{ transform: `translate(${x + dx}px, ${y + dy}px)` }}
            role="button"
            tabIndex={free(s) ? 0 : -1}
            aria-disabled={!free(s)}
            aria-pressed={picked === s}
            aria-label={`${PART_NAMES[part]}，在${SPOT_NAMES[s]}${fixed ? '，固定' : picked ? '，和它换位' : '，拿起'}`}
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
              <PartSymbol part={part} closed={closed} back={turned} />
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
      {bang ? <Bang at={bang === 'battery' ? [PINS.battery[0][0], 96] : SPOT_AT[bang]} /> : null}
    </svg>
  )
}

const Bang = ({ at: [x, y] }: { at: Point }) => (
  <path
    className="board-bang"
    d={`M${x} ${y - 30}l7 17 17 -9 -8 17 18 7 -18 6 8 17 -17 -8 -7 17 -7 -17 -17 8 8 -17 -18 -6 18 -7 -8 -17 17 9z`}
  />
)

/** The same three parts in small, for the buttons that choose between two ways of wiring them. */
export function MiniBoard({ parts }: { parts: Layout }) {
  return (
    <svg className="board-mini" viewBox="0 0 120 64" aria-hidden="true">
      <path className="board-wire" d="M2 22H118M60 22V60" />
      <circle className="board-joint" cx="60" cy="22" r="4" />
      {SPOTS.map((s) => (
        <g key={s} className="board-symbol" transform={s === 'low' ? 'translate(60 44) rotate(-90) scale(0.5)' : `translate(${s === 'in' ? 28 : 92} 22) scale(0.8)`}>
          <rect className="board-gap" x="-30" y="-13" width="60" height="26" />
          <PartSymbol part={parts[s]} closed={false} back={false} />
        </g>
      ))}
    </svg>
  )
}
