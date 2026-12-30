import type { CSSProperties, ReactNode } from 'react'
import type { Plan } from '../data/power'
import type { SupplyBlock } from '../data/supply'

/**
 * The drawings in the home page's block diagram. Not a circuit: which parts, how many, and how thick the wires.
 * Every block is one column of the same size, cropped at the sides on a phone, so keep parts between x = 26 and 74.
 * Converters in parallel are rows that run through all columns.
 */
const HEIGHT = 140
const MIDDLE = HEIGHT / 2
const BUS_VOLTS = 400

type Lane = { y: number; h: number }

/** One converter grows from 100 W to 4 kW, the largest that is built as one. */
export function lanesOf(plan: Plan | null): Lane[] {
  const n = plan?.modules ?? 1
  const size = plan ? Math.min(1, Math.log(plan.watts / 100) / Math.log(40)) : 0.5
  const h = n === 1 ? 60 + 70 * size : (HEIGHT - 6 - (n - 1) * 6) / n
  return Array.from({ length: n }, (_, i) => ({ y: MIDDLE + (i - (n - 1) / 2) * (h + 6), h }))
}

/** A wire's section grows with its current, so its width grows with the square root. */
const widthOf = (amps: number) => Math.max(1.2, 1.1 * Math.sqrt(amps))

/** The neutral runs this far below the line. */
const NEUTRAL = 11

/** `over`: passes above the wires drawn before it, without joining them. */
function Wire({ d, amps, side, over }: { d: string; amps?: number; side: 'high' | 'low' | 'neutral'; over?: boolean }) {
  const width = amps === undefined ? 2 : widthOf(amps)
  return (
    <>
      {over ? <path className="sa-bridge" d={d} style={{ strokeWidth: width + 3 } as CSSProperties} /> : null}
      <path
        className={`sa-wire sa-wire--${side}`}
        d={d}
        style={{ strokeWidth: width } as CSSProperties}
      />
      {amps === undefined ? null : <path className="sa-flow" d={d} />}
    </>
  )
}

const Frame = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <svg className={`sa ${className}`} viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    {children}
  </svg>
)

/** A switch, drawn as one. `turn`: which of the two groups it takes turns with. */
function Switch({ x, y, size, turn, kind }: { x: number; y: number; size: number; turn: 0 | 1; kind: string }) {
  const r = size / 2
  return (
    <g className={`sa-switch sa-switch--${kind} sa-turn-${turn}`} transform={`translate(${x} ${y})`}>
      <rect x={-r} y={-r} width={size} height={size} rx={size * 0.2} />
      <path d={`M${-r * 0.6} ${r * 0.35} h${r * 0.3} L${r * 0.35} ${-r * 0.45} M${r * 0.35} ${r * 0.35} h${r * 0.25}`} />
    </g>
  )
}

const SPOTS = {
  1: [[0, 0, 0]],
  2: [[0, -1, 0], [0, 1, 1]],
  4: [[-1, -1, 0], [1, -1, 1], [-1, 1, 1], [1, 1, 0]],
} as const

const humps = (n: number, r: number) => `a${r} ${r} 0 0 1 ${2 * r} 0 `.repeat(n)
const downHumps = (n: number, r: number, sweep: 0 | 1) => `a${r} ${r} 0 0 ${sweep} 0 ${2 * r} `.repeat(n)

function Part({ id, plan, y, h }: { id: string; plan: Plan | null } & Lane) {
  const mainsAmps = plan ? (plan.mains === 'three' ? plan.inputAmps : plan.inputAmps / plan.modules) : undefined
  const busAmps = plan ? plan.watts / plan.modules / BUS_VOLTS : undefined
  const outAmps = plan?.moduleAmps
  const through = `M-1 ${y} H101`
  const pitch = Math.min(h * 0.24, 23)
  const size = Math.min(h * 0.34, 22)
  if (id === 'filter') {
    return (
      <>
        <Wire d={`M-1 ${y + NEUTRAL} H34`} amps={mainsAmps} side="neutral" />
        <Wire d={through} amps={mainsAmps} side="high" />
        <rect className="sa-box" x="30" y={y - 14} width="40" height="28" rx="6" />
        <path className="sa-noise" d={`M34 ${y} l3 -8 l4 15 l4 -13 l3 10 l3 -4 H66`} />
      </>
    )
  }
  if (id === 'pfc') {
    const rows = plan?.phases === 2 ? [y - pitch, y + pitch] : [y]
    return rows.map((at) => (
      <g key={at}>
        <Wire d={`M-1 ${y} H28 V${at} H32`} amps={mainsAmps} side="high" />
        <Wire d={`M68 ${at} H72 V${y} H101`} amps={busAmps} side="high" />
        <path className="sa-coil" d={`M32 ${at} ${humps(3, 6)}`} />
      </g>
    ))
  }
  if (id === 'bus') {
    const tall = h * 0.62
    const wide = Math.min(30, tall * 0.55)
    return (
      <>
        <Wire d={through} amps={busAmps} side="high" />
        <rect className="sa-can" x={50 - wide / 2} y={y - tall / 2} width={wide} height={tall} rx={wide * 0.2} />
        <rect className="sa-can-band" x={50 + wide * 0.2} y={y - tall / 2 + 2} width={wide * 0.16} height={tall - 4} />
      </>
    )
  }
  if (id === 'transformer') {
    const r = Math.min(8, h * 0.11)
    return (
      <>
        <Wire d={`M-1 ${y} H40`} amps={busAmps} side="high" />
        <Wire d={`M60 ${y} H101`} amps={outAmps} side="low" />
        <path className="sa-coil sa-coil--high" d={`M40 ${y - 3 * r} ${downHumps(3, r, 1)}`} />
        <path className="sa-coil sa-coil--low" d={`M60 ${y - 3 * r} ${downHumps(3, r, 0)}`} />
      </>
    )
  }
  if (id === 'rectifier') {
    const rows = plan?.topology === 'flyback' || !plan ? [0] : [-1, 1]
    return (
      <>
        <Wire d={through} amps={outAmps} side="low" />
        {rows.map((r, i) =>
          plan && !plan.diodes ? (
            <Switch key={r} x={50} y={y + r * size * 0.62} size={size} turn={i === 0 ? 0 : 1} kind="sync" />
          ) : (
            <path
              key={r}
              className={plan ? 'sa-diode' : 'sa-open'}
              d={`M42 ${y + r * 11 - 8} v16 l13 -8 z M57 ${y + r * 11 - 8} v16`}
            />
          ),
        )}
      </>
    )
  }
  // The isolated converter: `bridge`, or `aux` when it is a flyback.
  return (
    <>
      <Wire d={through} amps={busAmps} side="high" />
      {plan ? (
        SPOTS[plan.switches].map(([dx, dy, turn]) => (
          <Switch
            key={`${dx} ${dy}`}
            x={50 + dx * size * 0.58}
            y={y + dy * size * 0.58}
            size={size}
            turn={turn}
            kind="main"
          />
        ))
      ) : (
        <>
          <rect className="sa-open" x="35" y={y - 15} width="30" height="30" rx="6" />
          <text className="sa-ask" x="50" y={y + 7}>
            ?
          </text>
        </>
      )}
    </>
  )
}

/** The band behind each converter: red tint up to the insulation, plain after it. */
function Band({ id, y, h }: { id: string } & Lane) {
  const top = y - h / 2
  if (id === 'transformer') {
    return (
      <>
        <path className="sa-band sa-band--high" d={`M-1 ${top} H50 V${top + h} H-1`} />
        <path className="sa-band sa-band--low" d={`M50 ${top} H101 M101 ${top + h} H50`} />
        <path className="sa-gap" d={`M50 ${top} V${top + h}`} />
      </>
    )
  }
  if (id === 'filter') return <path className="sa-band sa-band--high" d={`M101 ${top} H25 V${top + h} H101`} />
  if (id === 'rectifier') return <path className="sa-band sa-band--low" d={`M-1 ${top} H75 V${top + h} H-1`} />
  return (
    <>
      <rect className="sa-tint" x="-1" y={top} width="102" height={h} />
      <path className="sa-band sa-band--high is-open" d={`M-1 ${top} H101 M-1 ${top + h} H101`} />
    </>
  )
}

export function BlockArt({ id, plan }: { id: SupplyBlock['id']; plan: Plan | null }) {
  return (
    <Frame>
      {lanesOf(plan).map((lane, i) => (
        <g key={i}>
          <Band id={id} {...lane} />
          <Part id={id} plan={plan} {...lane} />
        </g>
      ))}
    </Frame>
  )
}

/** With three-phase mains every converter sits between its own line and the shared neutral, so it still gets 220 V. */
export function MainsArt({ plan }: { plan: Plan | null }) {
  const lanes = lanesOf(plan)
  const three = plan?.mains === 'three'
  const socket = plan?.mains === 'socket10' || plan?.mains === 'socket16'
  const breakers = three ? lanes.map((l) => l.y) : plan && !socket ? [MIDDLE] : []
  const box = three ? 130 : socket || !plan ? 30 : 44
  const amps = plan?.inputAmps
  const eachAmps = plan ? (three ? plan.inputAmps : plan.inputAmps / lanes.length) : undefined
  const rail = three ? 63 : 67
  const from = (three ? lanes[lanes.length - 1].y : MIDDLE) + NEUTRAL
  return (
    <Frame className="sa-end">
      {lanes.length === 1 ? (
        <Wire d={`M54 ${from} H101`} amps={amps} side="neutral" />
      ) : (
        <>
          <Wire d={`M54 ${from} H${rail}`} amps={amps} side="neutral" />
          {lanes.map((l) => (
            <Wire key={l.y} d={`M${rail} ${from} V${l.y + NEUTRAL} H101`} amps={eachAmps} side="neutral" />
          ))}
        </>
      )}
      {three || lanes.length === 1 ? (
        lanes.map((l) => <Wire key={l.y} d={`M54 ${l.y} H101`} amps={amps} side="high" over={three} />)
      ) : (
        <>
          {lanes.map((l) => (
            <Wire key={l.y} d={`M61 ${MIDDLE} V${l.y} H101`} amps={eachAmps} side="high" over />
          ))}
          <Wire d={`M54 ${MIDDLE} H61`} amps={amps} side="high" />
        </>
      )}
      <rect className="sa-box" x="31" y={MIDDLE - box / 2} width="26" height={box} rx="5" />
      {breakers.map((y) => (
        <g key={y} transform={`translate(44 ${y})`}>
          <rect className="sa-slot" x="-5" y="-13" width="10" height="26" rx="2.5" />
          <rect className="sa-lever" x="-3.5" y="-11.5" width="7" height="11" rx="1.5" />
        </g>
      ))}
      {breakers.length === 0 ? (
        <path className="sa-pins" d={`M44 ${MIDDLE - 8} v5 M38 ${MIDDLE + 2} l-3 5 M50 ${MIDDLE + 2} l3 5`} />
      ) : null}
    </Frame>
  )
}

export function OutputArt({ plan }: { plan: Plan | null }) {
  const lanes = lanesOf(plan)
  return (
    <Frame className="sa-end">
      {lanes.length > 1
        ? lanes.map((l) => <Wire key={l.y} d={`M-1 ${l.y} H36 V${MIDDLE}`} amps={plan?.moduleAmps} side="low" />)
        : null}
      <Wire d={`M${lanes.length > 1 ? 36 : -1} ${MIDDLE} H50`} amps={plan?.outputAmps} side="low" />
      <rect className="sa-box sa-box--out" x="46" y={MIDDLE - 20} width="22" height="40" rx="5" />
      <path className="sa-pins" d={`M53 ${MIDDLE - 9} h8 M57 ${MIDDLE - 13} v8 M53 ${MIDDLE + 9} h8`} />
    </Frame>
  )
}

/** More waves for more heat, and a fan once the case alone is not enough. */
export function Heat({ plan }: { plan: Plan }) {
  const waves = Math.max(1, Math.min(6, Math.round(Math.sqrt(plan.heat / 14))))
  return (
    <span className="power-heat">
      {plan.fan ? '用风扇吹' : '靠外壳散热'}
      <svg viewBox="0 0 120 28" aria-hidden="true">
        {plan.fan ? (
          <g transform="translate(14 14)">
            <g className="sa-fan">
              {[0, 120, 240].map((a) => (
                <path key={a} d="M0 0 C-8 -4 -6 -13 1 -13 C6 -11 5 -4 0 0 Z" transform={`rotate(${a})`} />
              ))}
            </g>
          </g>
        ) : null}
        {Array.from({ length: waves }, (_, i) => (
          <path key={i} className="sa-heat" d="M0 0 q-5 -5 0 -10 t0 -10" transform={`translate(${(plan.fan ? 40 : 8) + i * 14} 24)`} />
        ))}
      </svg>
    </span>
  )
}
