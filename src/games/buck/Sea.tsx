import type { ReactNode } from 'react'

export type Height = (volts: number) => number

type Props = {
  width: number
  height: number
  /** Input voltage: how high the water stands. */
  sea: number
  y: Height
  time: number
  /** Voltages with a line and a number on the left. */
  ticks: number[]
  summary: string
  children: ReactNode
}

/** Water up to the input voltage, a sea bed at 0 V, and sky above. */
export function Sea({ width, height, sea, y, time, ticks, summary, children }: Props) {
  const top = y(sea)
  const wave = Array.from({ length: Math.ceil(width / 12) + 2 }, (_, i) => `${i * 12} ${(top + 2.5 * Math.sin(i * 0.7 + time * 2)).toFixed(1)}`)
  return (
    <svg width={width} height={height} role="img" aria-label={summary}>
      <circle className="sea-sun" cx={width - 44} cy={Math.min(34, y(sea) / 3 + 10)} r="17" />
      <path className="sea-water" d={`M${wave.join('L')}V${height}H0z`} />
      <path className="sea-line" d={`M${wave.join('L')}`} />
      <rect className="sea-bed" x="0" y={y(0)} width={width} height={Math.max(0, height - y(0))} />
      {ticks.map((v) => (
        <g key={v}>
          <path className="sea-tick" d={`M0 ${y(v)}h${v === 0 ? width : 12}`} />
          <text className="sea-text" x="16" y={y(v) + (v === 0 ? 15 : 4)}>
            {v === 0 ? '0 V 海底' : `${v} V`}
          </text>
        </g>
      ))}
      {children}
    </svg>
  )
}
