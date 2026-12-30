import type { ReactNode } from 'react'
import type { Lesson } from '../data/course'
import { StageArt } from './stageArt'

/** Waveforms and simple diagrams, never circuit symbols, so nothing here can be read as a schematic. */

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

const samples = (n: number, f: (u: number) => [number, number]) =>
  trace(Array.from({ length: n + 1 }, (_, i) => f(i / n)))

/** LLC gain by first-harmonic approximation, Lm/Lr = 5, Q = 0.4, against f/fr from 0.4 to 2. */
const llcGain = samples(80, (u) => {
  const f = 0.4 + 1.6 * u
  const gain = 1 / Math.hypot(1 + (1 - 1 / (f * f)) / 5, 0.4 * (f - 1 / f))
  return [30 + 260 * u, 150 - 78 * gain]
})

const saturation = samples(60, (u) => [30 + 260 * u, 88 - 56 * Math.tanh((u - 0.5) * 6)])
const heating = samples(60, (u) => [30 + 260 * u, 146 - 82 * (1 - Math.exp(-u * 5))])

/** The bulk capacitor follows each peak, then falls slowly until the next one takes over. */
const busVoltage = (() => {
  let v = 0
  return samples(312, (u) => {
    v = Math.max(Math.abs(Math.sin(u * 3 * Math.PI)), v - 0.0026)
    return [30 + 260 * u, 146 - 104 * v]
  })
})()

/** The capacitor feeds the load alone until the secondary conducts and recharges it. */
const outputRipple = trace(
  [30, 117, 204].flatMap((x): [number, number][] => [[x, 120], [x + 30, 138], [x + 44, 122], [x + 58, 115], [x + 70, 113], [x + 87, 120]]),
)

/** Discontinuous flyback: the primary ramps up, then the secondary ramps down to zero. */
const repeat = (path: (x: number) => string) => [30, 117, 204].map(path).join(' ')

const ART: Record<string, ReactNode> = {
  'how-smps-works': (
    <>
      {[
        ['线性', 44, 0.55],
        ['开关', 108, 0.88],
      ].map(([name, y, useful]) => (
        <g key={name}>
          <text x="30" y={Number(y) + 20} {...label}>{name}</text>
          <rect x="70" y={y} width={210 * Number(useful)} height="30" fill={LINE} opacity="0.55" />
          <rect x={70 + 210 * Number(useful)} y={y} width={210 * (1 - Number(useful))} height="30" fill={AMBER} />
        </g>
      ))}
      <text x="70" y="34" {...label}>送到负载</text>
      <text x="250" y="34" {...label} fill={AMBER}>发热</text>
    </>
  ),
  'buck-boost': (
    <>
      <path d={pulses(65, 32, 46, 136)} fill="none" stroke={LINE} strokeWidth="2" />
      <path d="M30 91.7 H290" stroke={AMBER} strokeWidth="1.6" strokeDasharray="5 4" />
      <text x="30" y="36" {...label}>Boost 开关节点</text>
      <text x="216" y="160" {...label} fill={AMBER}>平均 = 输入</text>
    </>
  ),
  flyback: (
    <>
      <path d={repeat((x) => `M${x} 80 L${x + 34} 38 V80 H${x + 87}`)} fill="none" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <path d={repeat((x) => `M${x} 146 H${x + 34} V104 L${x + 76} 146 H${x + 87}`)} fill="none" stroke={AMBER} strokeWidth="2" strokeLinejoin="round" />
      <text x="30" y="28" {...label}>原边电流</text>
      <text x="30" y="166" {...label} fill={AMBER}>副边电流</text>
    </>
  ),
  'flyback-modes': (
    <>
      <path d={trace([[30, 60], [73, 34], [117, 60], [160, 34], [204, 60], [247, 34], [290, 60]])} fill="none" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <path d="M30 80 H290 M30 146 H290" stroke={DIM} strokeDasharray="4 4" />
      <path d={repeat((x) => `M${x} 146 L${x + 30} 104 L${x + 64} 146 H${x + 87}`)} fill="none" stroke={AMBER} strokeWidth="2" strokeLinejoin="round" />
      <text x="30" y="26" {...label}>CCM：不到零</text>
      <text x="30" y="166" {...label} fill={AMBER}>DCM：每周期回到零</text>
    </>
  ),
  'isolated-topologies': (
    <>
      <path d="M30 72 H290" stroke={DIM} strokeDasharray="4 4" />
      <path d={llcGain} fill="none" stroke={LINE} strokeWidth="2" />
      <circle cx="127.5" cy="72" r="4" fill="var(--oled-bg)" stroke={AMBER} strokeWidth="1.8" />
      <text x="138" y="64" {...label} fill={AMBER}>谐振点</text>
      <text x="236" y="166" {...label}>频率 →</text>
    </>
  ),
  controller: (
    <>
      <path d="M30 44 L290 84" stroke={AMBER} strokeWidth="1.4" strokeDasharray="5 4" />
      <path
        d={[30, 95, 160, 225].map((x) => {
          const on = (84 - 40 * ((x - 30) / 260)) / (2.6 + 40 / 260)
          return `M${x} 128 L${x + on} ${128 - 2.6 * on} V128 H${x + 65}`
        }).join(' ')}
        fill="none"
        stroke={LINE}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <text x="30" y="34" {...label} fill={AMBER}>控制信号</text>
      <text x="30" y="150" {...label}>开关管电流</text>
    </>
  ),
  'safety-spacing': (
    <>
      <path d="M30 84 H138 V136 H182 V84 H290 V156 H30 Z" fill="none" stroke={DIM} strokeWidth="1.6" />
      <path d="M70 80 H106 M214 80 H250" stroke="var(--scope-ch3)" strokeWidth="6" />
      <path d="M106 70 H214" stroke={LINE} strokeWidth="1.8" />
      <path d="M106 88 H134 V140 H186 V88 H214" fill="none" stroke={AMBER} strokeWidth="1.8" strokeDasharray="5 4" />
      <text x="132" y="58" {...label}>电气间隙</text>
      <text x="194" y="128" {...label} fill={AMBER}>爬电距离</text>
    </>
  ),
  'mains-safety': (
    <>
      <path d="M30 128 H290" stroke={AMBER} strokeWidth="1.4" strokeDasharray="5 4" />
      <path d={samples(60, (u) => [30 + 260 * u, 146 - 108 * Math.exp(-u * 3.2)])} fill="none" stroke={LINE} strokeWidth="2" />
      <text x="62" y="44" {...label}>断电后的电容电压</text>
      <text x="30" y="122" {...label} fill={AMBER}>安全电压</text>
      <text x="236" y="166" {...label}>时间 →</text>
    </>
  ),
  soldering: (
    <>
      <path d="M30 140 H290" stroke={DIM} strokeWidth="1.6" />
      {[12, 22, 40, 66, 96].map((h, i) => (
        <rect key={h} x={40 + i * 50} y={140 - h} width="32" height={h} fill="none" stroke={LINE} strokeWidth="1.8" />
      ))}
      <text x="40" y="34" {...label} fill={AMBER}>先焊矮的，再焊高的 →</text>
    </>
  ),
  'input-rectifier': (
    <>
      <path d={samples(156, (u) => [30 + 260 * u, 146 - 104 * Math.abs(Math.sin(u * 3 * Math.PI))])} fill="none" stroke={DIM} strokeWidth="1.6" />
      <path d={busVoltage} fill="none" stroke={LINE} strokeWidth="2" />
      <text x="30" y="30" {...label}>母线电压</text>
      <text x="30" y="166" {...label}>整流后没有电容时</text>
    </>
  ),
  'flyback-transformer': (
    <>
      <path d="M30 88 H290 M160 26 V150" stroke={DIM} strokeDasharray="4 4" />
      <path d={saturation} fill="none" stroke={LINE} strokeWidth="2" />
      <text x="168" y="34" {...label}>磁密</text>
      <text x="254" y="106" {...label}>电流</text>
      <text x="246" y="24" {...label} fill={AMBER}>饱和</text>
    </>
  ),
  'mosfet-rcd': (
    <>
      <path d="M30 146 H90" stroke={LINE} strokeWidth="2" />
      <path d={samples(150, (u) => [90 + 200 * u, u === 0 ? 146 : 84 - 50 * Math.exp(-u * 5) * Math.cos(u * 60)])} fill="none" stroke={LINE} strokeWidth="1.8" />
      <path d="M30 84 H290" stroke={AMBER} strokeWidth="1.4" strokeDasharray="5 4" />
      <text x="112" y="28" {...label}>关断尖峰</text>
      <text x="160" y="124" {...label} fill={AMBER}>母线 + 反射电压</text>
    </>
  ),
  'output-rectifier': (
    <>
      <path d={repeat((x) => `M${x} 80 H${x + 30} V38 L${x + 70} 80 H${x + 87}`)} fill="none" stroke={AMBER} strokeWidth="1.8" strokeLinejoin="round" />
      <path d={outputRipple} fill="none" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <text x="30" y="28" {...label} fill={AMBER}>副边电流</text>
      <text x="30" y="166" {...label}>输出电压纹波</text>
    </>
  ),
  'feedback-loop': (
    <>
      <path d="M30 92 H290" stroke={DIM} strokeDasharray="4 4" />
      <path d="M30 34 L175 92 L290 154" fill="none" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <circle cx="175" cy="92" r="4" fill="var(--oled-bg)" stroke={AMBER} strokeWidth="1.8" />
      <text x="184" y="84" {...label} fill={AMBER}>穿越频率</text>
      <text x="30" y="108" {...label}>0 dB</text>
      <text x="236" y="30" {...label}>环路增益</text>
    </>
  ),
  protection: (
    <>
      <path d="M30 62 H290" stroke={AMBER} strokeWidth="1.4" strokeDasharray="5 4" />
      <path d={trace([[30, 140], [56, 112], [82, 136], [108, 104], [134, 124], [156, 84], [178, 104], [198, 62], [220, 86], [236, 62], [258, 86], [274, 62], [290, 80]])} fill="none" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <text x="30" y="52" {...label} fill={AMBER}>限流点</text>
      <text x="214" y="120" {...label}>逐周期限流</text>
    </>
  ),
  thermal: (
    <>
      <path d="M30 46 H290" stroke={AMBER} strokeWidth="1.4" strokeDasharray="5 4" />
      <path d={heating} fill="none" stroke={LINE} strokeWidth="2" />
      <text x="30" y="36" {...label} fill={AMBER}>结温上限</text>
      <text x="222" y="86" {...label}>稳定温度</text>
      <text x="236" y="166" {...label}>时间 →</text>
    </>
  ),
  emi: (
    <>
      {[104, 70, 78, 50, 56, 36, 40, 26, 28, 18].map((h, i) => (
        <path key={i} d={`M${44 + i * 25} 146 V${146 - h}`} stroke={LINE} strokeWidth="3" />
      ))}
      <path d="M30 60 H120 V84 H290" fill="none" stroke={AMBER} strokeWidth="1.4" strokeDasharray="5 4" />
      <text x="236" y="76" {...label} fill={AMBER}>限值</text>
      <text x="236" y="166" {...label}>频率 →</text>
    </>
  ),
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
