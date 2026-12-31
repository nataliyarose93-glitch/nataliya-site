import { Face, type Mood } from '../how-smps-works/art'
import { BOARD, dotSize, JOINTS, pathsOf, PINS, WIRES, type Part, type Point } from './board'
import type { Currents } from './physics'

const line = (points: Point[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')
const WIRE = WIRES.map(line).join('')
const ARMS: (keyof Currents)[] = ['in', 'low', 'out', 'capacitor', 'load']
const DIODES: Part[] = ['d1', 'd2', 'd3', 'd4', 'valve']
/** Between the dots of a current. */
const GAP = 14

const middle = (part: Part): Point => [(PINS[part][0][0] + PINS[part][1][0]) / 2, (PINS[part][0][1] + PINS[part][1][1]) / 2]

/** What the circuit does at one moment. */
export type Now = {
  amps: Currents
  /** Moves the dots along, in dot spacings. */
  charge: number
  tone: 'on' | 'off'
}

type Props = {
  /** Without it no current is drawn. */
  now?: Now
  /** `both` where the picture is too slow to follow it. */
  gate: 'closed' | 'open' | 'both'
  mood: Mood
  /** Beside the numbered parts, as far as they are known. */
  read: { mains?: string; coil?: string; bus?: string; load?: string }
  /** Number of the waveform that belongs to the load. */
  loadNo?: number
  /** The mains wiring runs hot. */
  hot?: boolean
  bang?: Part
  /** What the bus feeds. */
  loadName?: string
  /** The part that the level is about. */
  mark?: Part
}

const No = ({ at: [x, y], n }: { at: Point; n: number }) => (
  <g className="pfc-no" transform={`translate(${x} ${y})`}>
    <circle r="8.5" />
    <text y="4.3" textAnchor="middle">{n}</text>
  </g>
)

/**
 * The mains, a bridge and a boost converter, with the currents of one moment. Geometry and connections come
 * from `board.ts`, which the tests compare with the netlist.
 */
export function Board({ now, gate, mood, read, loadNo, hot, bang, loadName = '音响', mark }: Props) {
  const [coilX, coilY] = middle('coil')
  const [mainsX, mainsY] = middle('mains')
  const [switchX, switchY] = middle('switch')
  const [valveX, valveY] = middle('valve')
  const [capacitorX, capacitorY] = middle('capacitor')
  const [loadX, loadY] = middle('load')
  const ground = BOARD.height - 8
  return (
    <svg
      className={`pfc-board${now ? ` is-${now.tone}` : ''}`}
      viewBox={`0 0 ${BOARD.width} ${BOARD.height}`}
      role="img"
      aria-label={`电网接在四个单向阀中间，后面是线圈、开关、单向阀、电容和${loadName}`}
    >
      {mark ? <Mark at={middle(mark)} /> : null}
      <path className="pfc-wire" d={WIRE} />
      {hot ? <path className="pfc-hot" d={pathsOf('in', 1).map(line).join('')} /> : null}
      {now ? ARMS.filter((arm) => now.amps[arm] !== 0).map((arm) => {
        const amps = now.amps[arm]
        const along = arm === 'in' ? 1 : Math.sign(amps)
        const paths = pathsOf(arm, amps).map(line)
        return (
          <g key={arm}>
            <path className="pfc-lit" d={paths.join('')} opacity={Math.min(1, Math.abs(amps) / 0.5)} />
            {paths.map((d) => (
              <path key={d} className="pfc-flow" d={d} strokeWidth={dotSize(amps)} strokeDashoffset={-along * (now.charge % 1) * GAP} />
            ))}
          </g>
        )
      }) : null}
      {JOINTS.map(([x, y]) => (
        <circle key={`${x} ${y}`} className="pfc-joint" cx={x} cy={y} r="4" />
      ))}

      <g className="pfc-part">
        <circle cx={mainsX} cy={mainsY} r="18" />
        <path d={`M${mainsX - 11} ${mainsY}c4 -13 8 -13 11 0c3 13 7 13 11 0`} />
        <rect className="pfc-blank" x={coilX - 27} y={coilY - 14} width="54" height="17" />
        <path className="pfc-thick" d={`M${coilX - 28} ${coilY}${'c0 -19 14 -19 14 0'.repeat(4)}`} />
        <rect className="pfc-blank" x={switchX - 6} y={switchY - 15} width="16" height="30" />
        <path d={`M${switchX} ${switchY - 24}v9M${switchX} ${switchY + 15}v9`} />
        {gate === 'open' ? null : <path className={gate === 'both' ? 'pfc-blur' : undefined} d={`M${switchX} ${switchY + 15}v-30`} />}
        {gate === 'closed' ? null : <path className={gate === 'both' ? 'pfc-blur' : undefined} d={`M${switchX} ${switchY + 15}l-15 -25`} />}
        <circle className="pfc-end" cx={switchX} cy={switchY - 15} r="3" />
        <circle className="pfc-end" cx={switchX} cy={switchY + 15} r="3" />
        <rect className="pfc-blank" x={capacitorX - 8} y={capacitorY - 6} width="16" height="12" />
        <path className="pfc-thick" d={`M${capacitorX - 15} ${capacitorY - 8}h30M${capacitorX - 15} ${capacitorY + 8}h30`} />
      </g>
      {DIODES.map((d) => {
        const [x, y] = middle(d)
        return <path key={d} className="pfc-diode" transform={`translate(${x} ${y})${d === 'valve' ? '' : ' rotate(-90)'}`} d="M-8 -9v18l15 -9zM8 -10v20" />
      })}
      <g className={`pfc-load${now && mood !== 'sleepy' ? ' is-lit' : ''}`} transform={`translate(${loadX} ${loadY})`}>
        <circle r="24" />
        <g transform="scale(0.72)">
          <Face mood={mood} x={0} y={-5} />
        </g>
      </g>

      <text className="pfc-text" x={mainsX} y={mainsY - 33} textAnchor="middle">整流桥</text>
      <No at={[mainsX - 17, mainsY + 30]} n={1} />
      <text className="pfc-text" x={mainsX - 5} y={mainsY + 34.5}>电网</text>
      {read.mains ? <text className="pfc-read is-high" x={mainsX} y={mainsY + 53} textAnchor="middle">{read.mains}</text> : null}
      <No at={[coilX - 19, 27]} n={2} />
      {read.coil ? <text className="pfc-read" x={coilX - 6} y="32.5">{read.coil}</text> : null}
      <text className="pfc-text" x={coilX} y={coilY + 21} textAnchor="middle">线圈</text>
      <text className="pfc-text" x={valveX + 2} y={valveY + 24} textAnchor="middle">单向阀</text>
      <text className="pfc-text" x={switchX + 12} y={switchY + 5}>开关</text>
      {gate === 'both' ? <text className="pfc-text is-small" x={switchX + 12} y={switchY + 20}>飞快通断</text> : null}
      <text className="pfc-text" x={capacitorX - 7} y={capacitorY + 40} textAnchor="end">电容</text>
      <No at={[capacitorX - 20, 27]} n={3} />
      <text className="pfc-text" x={capacitorX - 8} y="32">母线</text>
      {read.bus ? <text className="pfc-read is-high" x={capacitorX + 23} y="32.5">{read.bus}</text> : null}
      <text className="pfc-text" x={BOARD.width - 6} y={ground + 4} textAnchor="end">{loadName} {read.load}</text>
      {loadNo ? <No at={[loadX + 23, loadY - 33]} n={loadNo} /> : null}
      {bang ? <Bang at={middle(bang)} /> : null}
    </svg>
  )
}

/** Behind a part and its label. */
const Mark = ({ at: [x, y] }: { at: Point }) => <rect className="pfc-mark" x={x - 38} y={y - 46} width="76" height="72" rx="10" />

const Bang = ({ at: [x, y] }: { at: Point }) => (
  <path
    className="pfc-bang"
    d={`M${x} ${y - 30}l7 17 17 -9 -8 17 18 7 -18 6 8 17 -17 -8 -7 17 -7 -17 -17 8 8 -17 -18 -6 18 -7 -8 -17 17 9z`}
  />
)
