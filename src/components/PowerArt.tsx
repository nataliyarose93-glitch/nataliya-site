import type { CSSProperties } from 'react'
import { ampsText, TOPOLOGY_NAME, type Mains, type Plan } from '../data/power'

const WIDTH = 480
const MIDDLE = 128
const MODULE_X = 142
const OUT_X = 344

/** A wire's section grows with its current, so its width grows with the square root. Both sides share the scale. */
const wire = (amps: number) => 2.3 * Math.sqrt(amps)

const LABEL: Record<Mains, string> = { socket10: '10 A 插座', socket16: '16 A 插座', dedicated: '专用回路', three: '三相电' }

function Source({ mains }: { mains: Mains }) {
  if (mains === 'socket10' || mains === 'socket16') {
    const s = mains === 'socket10' ? 1 : 1.25
    return (
      <g transform={`translate(44 ${MIDDLE}) scale(${s})`}>
        <rect className="pa-box" x="-24" y="-24" width="48" height="48" rx="8" />
        <path className="pa-slot" d="M0 -14 v9 M-11 3 l-5 8 M11 3 l5 8" />
      </g>
    )
  }
  const levers = mains === 'three' ? [-18, 0, 18] : [0]
  const half = mains === 'three' ? 34 : 22
  return (
    <g transform={`translate(44 ${MIDDLE})`}>
      <rect className="pa-box" x={-half} y="-34" width={half * 2} height="68" rx="8" />
      {levers.map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <rect className="pa-slotbox" x="-6" y="-17" width="12" height="34" rx="3" />
          <rect className="pa-lever" x="-4" y="-15" width="8" height="14" rx="2" />
        </g>
      ))}
    </g>
  )
}

/** One converter: PFC coils and switches on the mains side, the isolation line, the output side. */
function Module({ plan, y, height, width }: { plan: Plan; y: number; height: number; width: number }) {
  const x = MODULE_X + (OUT_X - MODULE_X - width) / 2
  const split = width * 0.74
  const mid = height / 2
  const coilGap = Math.min(24, height * 0.36)
  const cell = Math.min(24, height * 0.36)
  const spots = {
    1: [[0, 0]],
    2: [[0, -0.5], [0, 0.5]],
    4: [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]],
  }[plan.switches]
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect className="pa-module" width={width} height={height} rx="10" />
      <path className="pa-high" d={`M10 1.5 H${split} V${height - 1.5} H10 A8.5 8.5 0 0 1 1.5 ${height - 10} V10 A8.5 8.5 0 0 1 10 1.5 Z`} />
      <line className="pa-gap" x1={split} x2={split} y1="3" y2={height - 3} />
      {Array.from({ length: plan.phases }, (_, i) => (
        <path
          key={i}
          className="pa-coil"
          d="M-18 4 a6 6 0 0 1 12 0 a6 6 0 0 1 12 0 a6 6 0 0 1 12 0"
          transform={`translate(${split * 0.27} ${mid + (i - (plan.phases - 1) / 2) * coilGap})`}
        />
      ))}
      {spots.map(([dx, dy]) => (
        <rect
          key={`${dx} ${dy}`}
          className="pa-switch"
          x={split * 0.72 + dx * cell - cell * 0.36}
          y={mid + dy * cell - cell * 0.36}
          width={cell * 0.72}
          height={cell * 0.72}
          rx="3"
        />
      ))}
      {plan.fan ? (
        <g transform={`translate(${split + (width - split) / 2} ${mid})`}>
          <g className="pa-fan">
            {[0, 120, 240].map((a) => (
              <path key={a} d="M0 0 C-8 -4 -6 -13 1 -13 C6 -11 5 -4 0 0 Z" transform={`rotate(${a})`} />
            ))}
          </g>
        </g>
      ) : null}
    </g>
  )
}

/** Not a circuit: how thick the wires, how many converters, and what is inside each. */
export function PowerArt({ plan }: { plan: Plan }) {
  const { mains, modules, outputAmps, inputAmps, moduleAmps, heat } = plan
  // From 0 at 100 W to 1 at 4 kW, the largest single converter.
  const size = Math.min(1, Math.log(plan.watts / modules / 100) / Math.log(40))
  const width = modules > 1 ? 176 : 110 + 76 * size
  const height = modules > 1 ? (172 - (modules - 1) * 12) / modules : 66 + 84 * size
  const rows = Array.from({ length: modules }, (_, i) => MIDDLE + (i - (modules - 1) / 2) * (height + 12))
  const left = MODULE_X + (OUT_X - MODULE_X - width) / 2
  const right = left + width
  const top = rows[0] - height / 2
  const waves = Math.max(1, Math.min(6, Math.round(Math.sqrt(heat / 14))))
  const feed = mains === 'three' ? inputAmps : inputAmps / modules
  const wires: { d: string; amps: number; side: 'in' | 'out' }[] = []
  for (const [i, y] of rows.entries()) {
    const from = mains === 'three' ? MIDDLE + (i - 1) * 18 : MIDDLE
    const bend = mains === 'three' ? 100 + (i === 1 ? 0 : 6) : 104
    wires.push({ side: 'in', amps: feed, d: `M${modules > 1 && mains !== 'three' ? bend : 66} ${from} H${bend} V${y} H${left}` })
    wires.push({ side: 'out', amps: moduleAmps, d: `M${right} ${y} H376 V${MIDDLE}` })
  }
  if (modules > 1 && mains !== 'three') wires.push({ side: 'in', amps: inputAmps, d: `M66 ${MIDDLE} H104` })
  wires.push({ side: 'out', amps: outputAmps, d: `M${modules > 1 ? 376 : right} ${MIDDLE} H414` })

  const what = `${LABEL[mains]}进电，每根线 ${ampsText(inputAmps)}。${modules} 台${TOPOLOGY_NAME[plan.topology]}，每台 PFC ${plan.phases} 路，开关 ${plan.switches} 只。输出 ${ampsText(outputAmps)}。`
  return (
    <figure className="power-art">
      <svg viewBox={`0 0 ${WIDTH} 252`} role="img" aria-label={what}>
        {wires.map((w) => (
          <g key={w.d}>
            <path className={`pa-wire pa-wire--${w.side}`} d={w.d} style={{ strokeWidth: wire(w.amps) } as CSSProperties} />
            <path className="pa-flow" d={w.d} />
          </g>
        ))}
        <Source mains={mains} />
        {rows.map((y, i) => (
          <Module key={i} plan={plan} y={y - height / 2} height={height} width={width} />
        ))}
        <g className="pa-heat">
          {Array.from({ length: waves }, (_, i) => (
            <path
              key={i}
              d="M0 0 q-5 -5 0 -10 t0 -10"
              transform={`translate(${(left + right) / 2 + (i - (waves - 1) / 2) * 20} ${top - 6})`}
            />
          ))}
        </g>
        <g transform={`translate(440 ${MIDDLE})`}>
          <rect className="pa-box" x="-32" y="-26" width="64" height="52" rx="8" />
          <text y="6">48 V</text>
        </g>
        <text className="pa-note" x="48" y={MIDDLE + 60}>
          {LABEL[mains]}
        </text>
        <text className="pa-note" x="440" y={MIDDLE + 60}>
          {ampsText(outputAmps)}
        </text>
      </svg>
      <figcaption>
        <span className="pa-key pa-key--coil">PFC 的电感</span>
        <span className="pa-key pa-key--switch">隔离变换的开关</span>
        <span className="pa-key pa-key--gap">绝缘</span>
        <span>线越粗，电流越大</span>
      </figcaption>
    </figure>
  )
}
