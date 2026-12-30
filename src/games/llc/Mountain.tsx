import type { ReactNode } from 'react'
import { useSize } from '../kit/hooks'
import { Meter } from '../kit/Meter'
import { Plot } from '../kit/Plot'
import { Servers } from './art'
import { DEAD_TIME, SOFT_VOLTS, softEdge, swing, TANK, TURNS, VOUT, type Condition, type Curve, type Steady, type Tank } from './physics'

/** Frequencies on the slider and across the drawing, on a log scale in both. */
export const RANGE: [number, number] = [44e3, 190e3]
/** What has to be solved: the drawing runs a little past the slider. */
export const SOLVED: [number, number] = [36e3, 226e3]
const VOLTS: [number, number] = [30, 70]
/** Above this the drawing is squeezed, so that the summit stays in sight. */
const SQUEEZE = 54
const squeeze = (v: number) => (v < SQUEEZE ? v : SQUEEZE + (VOLTS[1] - SQUEEZE) * (1 - Math.exp((SQUEEZE - v) / (VOLTS[1] - SQUEEZE))))
/** Half the width of the green line. */
export const NEAR = 1

export type Place = {
  px: (f: number) => number
  py: (volts: number) => number
  ground: (f: number) => number
  width: number
  height: number
}

type Props = {
  title: string
  summary: string
  curve: Curve
  tank?: Tank
  world: Condition
  good: boolean
  children: (at: Place) => ReactNode
}

/** Output voltage against frequency, drawn as a mountain. Past the summit lies the end of soft switching. */
export function Mountain({ title, summary, curve, tank = TANK, world, good, children }: Props) {
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const decades = Math.log(RANGE[1] / RANGE[0])
  const px = (f: number) => 34 + (Math.log(f / RANGE[0]) / decades) * (width - 68)
  const at = (x: number) => RANGE[0] * Math.exp(((x - 34) / (width - 68)) * decades)
  const py = (v: number) => height - 14 - ((squeeze(v) - VOLTS[0]) / (VOLTS[1] - VOLTS[0])) * (height - 62)
  const volts = (f: number) => (gainAt(curve, f) * world.vbus) / TURNS
  const place: Place = { px, py, ground: (f) => py(volts(f)), width, height }
  const edge = px(Math.max(RANGE[0], softEdge(tank, curve, world.vbus)))
  const outline = Array.from({ length: 131 }, (_, i) => -5 + (i / 130) * (width + 10))
    .map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${place.ground(at(x)).toFixed(1)}`)
    .join('')

  return (
    <div className="g-scope" ref={ref}>
      {width > 0 ? (
        <svg width={width} height={height} role="img" aria-label={summary}>
          <clipPath id="peak">
            <path d={`${outline}V${height + 5}H-5Z`} />
          </clipPath>
          <path className="peak-ground" d={`${outline}V${height + 5}H-5Z`} />
          {edge > px(RANGE[0]) + 2 ? (
            <g clipPath="url(#peak)">
              <rect className="peak-cliff" x="0" width={edge} y="0" height={height} />
            </g>
          ) : null}
          <rect className="g-band is-goal" x="0" width={width} y={py(VOUT + NEAR)} height={py(VOUT - NEAR) - py(VOUT + NEAR)} />
          <text className="peak-note is-ok" x={width - 8} y={py(VOUT + NEAR) - 6} textAnchor="end">
            {VOUT} V
          </text>
          {children(place)}
        </svg>
      ) : null}
      <span className="g-plot-title">{title}</span>
      <div className="peak-status">
        <span>输入 {world.vbus.toFixed(0)} V</span>
        <Servers load={world.load} ok={good} />
      </div>
    </div>
  )
}

/** Same reading as `readCurve`, for the one number the outline needs. */
function gainAt({ f, at }: Curve, want: number) {
  const pos = ((want - f[0]) / (f[f.length - 1] - f[0])) * (f.length - 1)
  const i = Math.max(0, Math.min(f.length - 2, Math.floor(pos)))
  return at[i].gain + (at[i + 1].gain - at[i].gain) * Math.max(0, Math.min(1, pos - i))
}

/** Output meter, and what the voltage across a switch does just before it turns on. */
export function Readings({ state, world, tank = TANK }: { state: Steady; world: Condition; tank?: Tank }) {
  const { vbus } = world
  const vout = (state.gain * vbus) / TURNS
  const wave =
    state.ir > 0
      ? swing(tank, { vbus, ir: state.ir * vbus, im: state.im * vbus, capVolts: state.vc * vbus, reflected: state.gain * vbus }, DEAD_TIME, 5e-9).map(
          ({ t, volts }): [number, number] => [t * 1e9, volts],
        )
      : ([[0, vbus], [DEAD_TIME * 1e9, vbus]] as [number, number][])
  const left = wave[wave.length - 1][1]
  const soft = left <= SOFT_VOLTS
  const end = DEAD_TIME * 1e9
  return (
    <div className="peak-side">
      <div className="g-panel">
        <Meter label="输出" value={vout - 24} max={48} text={`${vout.toFixed(1)} V`} goal={[VOUT - NEAR - 24, VOUT + NEAR - 24]} goalText={`要 ${VOUT} V`} />
      </div>
      <Plot
        title="开关两端的电压"
        summary={soft ? '开关接通前，两端的电压已经降到零' : `开关接通时，两端还有 ${left.toFixed(0)} 伏`}
        x={[-60, end + 90]}
        y={[-60, 460]}
        traces={[
          { points: [[-60, vbus], ...wave, [end, 0], [end + 90, 0]], tone: soft ? 'third' : 'second', fillTo: 0 },
          { points: [[end, -60], [end, 460]], tone: 'guide', dashed: true },
        ]}
        marks={[{ at: 170, text: soft ? '先降到 0，再接通' : `还有 ${left.toFixed(0)} V 就接通`, tone: soft ? 'third' : 'second' }]}
      />
    </div>
  )
}
