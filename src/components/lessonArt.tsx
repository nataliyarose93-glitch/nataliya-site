import type { ReactNode } from 'react'
import type { Lesson } from '../data/course'
import { StageArt } from './stageArt'

/** Waveforms only, never circuit symbols, so nothing here can be read as a schematic. */

const LINE = 'var(--scope-ch1)'
const AMBER = 'var(--scope-ch2)'
const DIM = 'rgba(126,160,196,0.42)'
const label = {
  fontFamily: 'var(--font-mono)',
  fontSize: 11,
  fill: 'rgba(232,238,244,0.72)',
} as const

const trace = (points: [number, number][]) =>
  'M' + points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')

const TAU = 52
const charge = trace(
  Array.from({ length: 53 }, (_, i) => [30 + i * 5, 146 - 112 * (1 - Math.exp((-i * 5) / TAU))]),
)

const triangle = trace(
  Array.from({ length: 9 }, (_, i) => [30 + Math.floor(i / 2) * 65 + (i % 2) * 27, i % 2 ? 58 : 118]),
)

const pulses = (period: number, on: number, top: number, bottom: number) =>
  `M30 ${bottom} ` +
  Array.from({ length: Math.floor(260 / period) }, (_, i) => {
    const x = 30 + i * period
    return `H${x} V${top} H${x + on} V${bottom}`
  }).join(' ') +
  ' H290'

const ART: Record<string, ReactNode> = {
  capacitor: (
    <>
      <path d="M30 34 H290" stroke={DIM} strokeDasharray="4 4" />
      <path d={charge} fill="none" stroke={LINE} strokeWidth="2" />
      <path d={`M${30 + TAU} 150 V75.2 H30`} fill="none" stroke={AMBER} strokeDasharray="3 3" />
      <circle cx={30 + TAU} cy="75.2" r="4" fill="var(--oled-bg)" stroke={AMBER} strokeWidth="1.8" />
      <text x={36 + TAU} y="92" {...label}>63%</text>
      <text x={26 + TAU} y="165" {...label}>1τ</text>
    </>
  ),
  inductor: (
    <>
      <path d="M30 88 H290" stroke={AMBER} strokeWidth="1.4" strokeDasharray="5 4" />
      <path d={triangle} fill="none" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <text x="30" y="42" {...label}>电感电流</text>
      <text x="206" y="150" {...label} fill={AMBER}>平均 = 负载</text>
    </>
  ),
  'mosfet-pwm': (
    <>
      <path d={pulses(65, 26, 46, 132)} fill="none" stroke={LINE} strokeWidth="2" />
      <path d="M30 97.6 H290" stroke={AMBER} strokeWidth="1.6" strokeDasharray="5 4" />
      <text x="30" y="34" {...label}>占空比 40%</text>
      <text x="246" y="90" {...label} fill={AMBER}>平均</text>
    </>
  ),
  buck: (
    <>
      <path d={pulses(43, 18, 34, 84)} fill="none" stroke={LINE} strokeWidth="1.8" />
      <path
        d={trace(Array.from({ length: 131 }, (_, i) => [30 + i * 2, 128 + 3 * Math.sin((i * 4 * Math.PI) / 43)]))}
        fill="none"
        stroke={AMBER}
        strokeWidth="2"
      />
      <text x="30" y="25" {...label}>切碎</text>
      <text x="30" y="156" {...label} fill={AMBER}>抹平</text>
    </>
  ),
  'first-led': (
    <>
      {[
        [70, 0.95],
        [160, 0.5],
        [250, 0.18],
      ].map(([x, glow]) => (
        <g key={x}>
          <circle cx={x} cy="82" r="38" fill="#ff5a4f" opacity={glow * 0.28} />
          <circle cx={x} cy="82" r="18" fill="#ff5a4f" opacity={glow} />
          <circle cx={x} cy="82" r="18" fill="none" stroke="#ff8a80" strokeWidth="1.4" />
        </g>
      ))}
      <text x="50" y="148" {...label}>330 Ω</text>
      <text x="144" y="148" {...label}>1 kΩ</text>
      <text x="230" y="148" {...label}>10 kΩ</text>
    </>
  ),
}

export function LessonArt({ lesson, className }: { lesson: Lesson; className?: string }) {
  const art = ART[lesson.id]
  if (!art && lesson.stages[0]) return <StageArt id={lesson.stages[0]} className={className} />
  return (
    <svg className={className} viewBox="0 0 320 176" aria-hidden="true">
      {art}
    </svg>
  )
}
