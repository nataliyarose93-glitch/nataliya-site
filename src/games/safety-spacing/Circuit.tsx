import { Figure } from './art'
import { AT, JOINTS, LOW, MIDDLE, PINS, TOP, VIEW, WIRES, type Part, type Point } from './circuit'

const line = (points: Point[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')
const isSafe = (wire: Point[]) => wire[0][0] > AT.join
const HOT_WIRE = WIRES.filter((w) => !isSafe(w)).map(line).join('')
const SAFE_WIRE = WIRES.filter(isSafe).map(line).join('')
const DIODES: Part[] = ['d1', 'd2', 'd3', 'd4', 'valve']

const No = ({ at: [x, y], n }: { at: Point; n: number }) => (
  <g className="pfc-no" transform={`translate(${x} ${y})`}>
    <circle r="8.5" />
    <text y="4.3" textAnchor="middle">{n}</text>
  </g>
)
const Earth = ({ at: [x, y] }: { at: Point }) => <path d={`M${x - 8} ${y}h16M${x - 5} ${y + 4}h10M${x - 2} ${y + 8}h4`} />

type Props = {
  /** Volts against earth of the bottom wire, the upper bus wire and the output, once they are known. */
  read?: { low: string; high: string; out: string }
  /** Everything to the right of this can be touched. */
  border?: number
  mood: 'calm' | 'happy' | 'back'
}

/** The supply from the mains to a hand on the 48 V plug. Connections come from `circuit.ts`. */
export function Circuit({ read, border, mood }: Props) {
  const box = TOP - 18
  const tall = LOW - TOP + 36
  return (
    <svg className="pfc-board ss-circuit" viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} role="img" aria-label="电网、整流桥、线圈、开关、单向阀和母线电容，后面是带变压器的隔离级，再后面是人会碰到的 48 V 插头">
      {border === undefined ? null : (
        <>
          <rect className="ss-zone is-hot" x="0" y="0" width={border} height={VIEW.height} />
          <rect className="ss-zone is-safe" x={border} y="0" width={VIEW.width - border} height={VIEW.height} />
          <text className="ss-zone-name is-hot" x={border - 8} y="15" textAnchor="end">不能碰</text>
          <text className="ss-zone-name is-safe" x={border + 8} y="15">人会碰到</text>
        </>
      )}
      <path className={`pfc-wire${read ? ' ss-hot' : ''}`} d={HOT_WIRE} />
      <path className={`pfc-wire${read ? ' ss-safe' : ''}`} d={SAFE_WIRE} />
      {JOINTS.map(([x, y]) => (
        <circle key={`${x} ${y}`} className={`pfc-joint${read ? (x > AT.join ? ' ss-safe' : ' ss-hot') : ''}`} cx={x} cy={y} r="4" />
      ))}

      <g className="pfc-part">
        <circle cx={AT.mains} cy={MIDDLE} r="15" />
        <path d={`M${AT.mains - 9} ${MIDDLE}c3 -11 7 -11 9 0c2 11 6 11 9 0`} />
        <rect className="pfc-blank" x={AT.coil - 14} y={TOP - 12} width="28" height="15" />
        <path className="pfc-thick" d={`M${AT.coil - 15} ${TOP}${'c0 -15 10 -15 10 0'.repeat(3)}`} />
        <rect className="pfc-blank" x={AT.x - 6} y={MIDDLE - 11} width="16" height="22" />
        <path d={`M${AT.x} ${MIDDLE + 11}l-12 -20`} />
        <circle className="pfc-end" cx={AT.x} cy={MIDDLE - 11} r="2.5" />
        <circle className="pfc-end" cx={AT.x} cy={MIDDLE + 11} r="2.5" />
        <rect className="pfc-blank" x={AT.capacitor - 7} y={MIDDLE - 5} width="14" height="10" />
        <path className="pfc-thick" d={`M${AT.capacitor - 12} ${MIDDLE - 7}h24M${AT.capacitor - 12} ${MIDDLE + 7}h24`} />
        <Earth at={PINS.neutral[0]} />
        <Earth at={PINS.earthed[0]} />
        {[AT.chop, AT.join].map((x) => <rect key={x} className="ss-box" x={x - 15} y={box} width="30" height={tall} rx="6" />)}
        <path d={`M${AT.chop + 15} ${MIDDLE - 24}h7${'c12 0 12 12 0 12'.repeat(4)}h-7M${AT.join - 15} ${MIDDLE - 24}h-7${'c-12 0 -12 12 0 12'.repeat(4)}h7`} />
        <rect className="ss-plug" x={AT.plug - 8} y={MIDDLE - 16} width="17" height="32" rx="4" />
      </g>
      {DIODES.map((d) => {
        const [[ax, ay], [bx, by]] = PINS[d]
        return <path key={d} className="pfc-diode" transform={`translate(${(ax + bx) / 2} ${(ay + by) / 2})${d === 'valve' ? '' : ' rotate(-90)'}`} d="M-6 -7v14l12 -7zM6 -8v16" />
      })}
      {border === undefined ? null : <path className="ss-border" d={`M${border} 20V188`} />}
      <g transform="translate(371 128) scale(0.62)"><Figure mood={mood} /></g>

      <text className="pfc-text is-small" x={AT.mains} y={MIDDLE - 22} textAnchor="middle">电网</text>
      <text className="pfc-text is-small" x={AT.n} y={MIDDLE + 38} textAnchor="middle">大地</text>
      <text className="pfc-text is-small ss-down" x={AT.chop} y={TOP + 30} textAnchor="middle">{[...'变成交流'].map((c, i) => <tspan key={c} x={AT.chop} dy={i ? 15 : 0}>{c}</tspan>)}</text>
      <text className="pfc-text is-small ss-down" x={AT.join} y={TOP + 30} textAnchor="middle">{[...'变回直流'].map((c, i) => <tspan key={c} x={AT.join} dy={i ? 15 : 0}>{c}</tspan>)}</text>
      <text className="pfc-text is-small" x="268" y="209" textAnchor="middle">变压器</text>
      <No at={[14, 198]} n={1} />
      <text className="pfc-text" x="27" y="202.5">最下面这根线</text>
      <text className={`pfc-read${read ? ' is-high' : ''}`} x="112" y="203">{read ? read.low : '？V'}</text>
      <No at={[128, 48]} n={2} />
      <text className="pfc-text" x="141" y="52.5">母线</text>
      <text className={`pfc-read${read ? ' is-high' : ''}`} x="171" y="53">{read ? read.high : ''}</text>
      <No at={[334, 48]} n={3} />
      <text className="pfc-read is-safe" x="347" y="53">{read ? read.out : '48 V'}</text>
    </svg>
  )
}
