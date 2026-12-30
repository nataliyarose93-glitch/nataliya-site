import type { ReactNode } from 'react'
import type { Lesson } from '../data/course'
import { StageArt } from './stageArt'

/** Waveforms and simple diagrams, never circuit symbols, so nothing here can be read as a schematic. */

const LINE = 'var(--scope-ch1)'
const AMBER = 'var(--scope-ch2)'
const DIM = 'var(--scope-dim)'
const label = {
  fontFamily: 'var(--font-mono)',
  fontSize: 11,
  fill: 'var(--oled-muted)',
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

/** The same core without and with an air gap: the gap lowers the slope, not the saturation level. */
const magnetisation = (slope: number) =>
  samples(80, (u) => [30 + 260 * u, 88 - 56 * Math.tanh((u - 0.5) * slope)])

/** PFC inductor current over half a mains cycle: a sine with switching ripple on it. */
const pfcInductorCurrent = trace(
  Array.from({ length: 41 }, (_, i) => {
    const sine = Math.sin((i / 40) * Math.PI)
    return [30 + i * 6.5, 146 - 84 * sine - (i % 2 ? 1 : -1) * 9 * sine]
  }),
)
const heating = samples(60, (u) => [30 + 260 * u, 146 - 82 * (1 - Math.exp(-u * 5))])

const square = (shift: number, top: number, bottom: number) =>
  `M30 ${bottom} ` +
  [0, 1, 2]
    .map((n) => `H${30 + shift + n * 84} V${top} H${30 + shift + n * 84 + 42} V${bottom}`)
    .join(' ') +
  ' H290'

/** At resonance the tank current is a sine that meets the magnetising current at each half period. */
const HALF = 65
const MAGNETISING = 14
const tankCurrent = samples(208, (u) => {
  const half = Math.floor((u * 260) / HALF)
  const angle = ((u * 260 - half * HALF) / HALF) * Math.PI - Math.asin(MAGNETISING / 50)
  return [30 + 260 * u, 88 - (half % 2 ? -1 : 1) * 50 * Math.sin(angle)]
})
const magnetising = trace(
  [0, 1, 2, 3, 4].map((n) => [30 + n * HALF, 88 + (n % 2 ? -1 : 1) * MAGNETISING]),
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
  flyback: (
    <>
      <path d={repeat((x) => `M${x} 80 L${x + 34} 38 V80 H${x + 87}`)} fill="none" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <path d={repeat((x) => `M${x} 146 H${x + 34} V104 L${x + 76} 146 H${x + 87}`)} fill="none" stroke={AMBER} strokeWidth="2" strokeLinejoin="round" />
      <text x="30" y="28" {...label}>原边电流</text>
      <text x="30" y="166" {...label} fill={AMBER}>副边电流</text>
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
  llc: (
    <>
      <path d="M30 72 H290" stroke={DIM} strokeDasharray="4 4" />
      <path d={llcGain} fill="none" stroke={LINE} strokeWidth="2" />
      <circle cx="127.5" cy="72" r="4" fill="var(--oled-bg)" stroke={AMBER} strokeWidth="1.8" />
      <text x="138" y="64" {...label} fill={AMBER}>谐振点</text>
      <text x="236" y="166" {...label}>频率 →</text>
    </>
  ),
  'magnetics-basics': (
    <>
      <path d="M30 88 H290 M160 26 V150" stroke={DIM} strokeDasharray="4 4" />
      <path d={magnetisation(12)} fill="none" stroke={LINE} strokeWidth="2" />
      <path d={magnetisation(3.4)} fill="none" stroke={AMBER} strokeWidth="2" />
      <text x="128" y="34" {...label}>磁密</text>
      <text x="254" y="106" {...label}>电流</text>
      <text x="246" y="24" {...label} fill={LINE}>饱和</text>
      <text x="222" y="72" {...label} fill={AMBER}>加气隙</text>
    </>
  ),
  'inductor-design': (
    <>
      <path d="M30 146 H290" stroke={DIM} strokeWidth="1.4" />
      <path d="M30 36 H290" stroke={AMBER} strokeWidth="1.4" strokeDasharray="5 4" />
      <path d={pfcInductorCurrent} fill="none" stroke={LINE} strokeWidth="1.8" strokeLinejoin="round" />
      <text x="30" y="28" {...label} fill={AMBER}>饱和电流</text>
      <text x="124" y="128" {...label}>电感电流</text>
      <text x="206" y="166" {...label}>半个市电周期</text>
    </>
  ),
  'transformer-design': (
    <>
      <path d="M60 24 H260 V148 H60 Z M84 48 V124 H236 V48 Z" fill={DIM} fillOpacity="0.28" fillRule="evenodd" stroke={DIM} strokeWidth="1.4" />
      {[98, 222].map((x) =>
        [58, 72, 86, 100, 114].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="5" fill={LINE} />),
      )}
      {[138, 154, 170].map((x) => (
        <rect key={x} x={x} y="54" width="8" height="64" rx="1" fill={AMBER} />
      ))}
      <path d="M118 48 V124 M200 48 V124" stroke="var(--scope-ch3)" strokeWidth="1.8" strokeDasharray="4 3" />
      <text x="86" y="166" {...label} fill={LINE}>原边</text>
      <text x="147" y="166" {...label} fill={AMBER}>副边</text>
      <text x="200" y="166" {...label} fill="var(--scope-ch3)">绝缘</text>
      <text x="138" y="40" {...label}>磁芯窗口</text>
    </>
  ),
  'control-loop': (
    <>
      <path d="M30 92 H290" stroke={DIM} strokeDasharray="4 4" />
      <path d="M30 34 L175 92 L290 154" fill="none" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <circle cx="175" cy="92" r="4" fill="var(--oled-bg)" stroke={AMBER} strokeWidth="1.8" />
      <text x="184" y="84" {...label} fill={AMBER}>穿越频率</text>
      <text x="30" y="108" {...label}>0 dB</text>
      <text x="236" y="30" {...label}>环路增益</text>
    </>
  ),
  simulation: (
    <>
      <path d="M30 146 H90" stroke={LINE} strokeWidth="2" />
      <path d={samples(150, (u) => [90 + 200 * u, u === 0 ? 146 : 84 - 50 * Math.exp(-u * 5) * Math.cos(u * 60)])} fill="none" stroke={LINE} strokeWidth="1.8" />
      <path d="M30 84 H290" stroke={AMBER} strokeWidth="1.4" strokeDasharray="5 4" />
      <text x="112" y="28" {...label}>加上寄生参数</text>
      <text x="160" y="124" {...label} fill={AMBER}>理想模型</text>
    </>
  ),
  pfc: (
    <>
      <path d="M30 88 H290" stroke={DIM} strokeDasharray="4 4" />
      <path d={samples(130, (u) => [30 + 260 * u, 88 - 54 * Math.sin(u * 4 * Math.PI)])} fill="none" stroke={DIM} strokeWidth="1.8" />
      <path d={samples(130, (u) => [30 + 260 * u, 88 - 36 * Math.sin(u * 4 * Math.PI)])} fill="none" stroke={LINE} strokeWidth="2" />
      <text x="30" y="26" {...label}>输入电压</text>
      <text x="30" y="166" {...label} fill={LINE}>输入电流和它同步</text>
    </>
  ),
  bridge: (
    <>
      <path d="M30 88 H290" stroke={DIM} strokeDasharray="4 4" />
      <path d="M30 88 H40 V44 H84 V88 H94 V132 H138 V88 H148 V44 H192 V88 H202 V132 H246 V88 H290" fill="none" stroke={LINE} strokeWidth="2" />
      <path d="M84 78 V98 M94 78 V98 M138 78 V98 M148 78 V98 M192 78 V98 M202 78 V98" stroke={AMBER} strokeWidth="1.4" />
      <text x="30" y="30" {...label}>变压器电压</text>
      <text x="210" y="80" {...label} fill={AMBER}>死区</text>
    </>
  ),
  'phase-shift': (
    <>
      <path d={square(0, 24, 43)} fill="none" stroke={DIM} strokeWidth="1.8" />
      <path d={square(16, 65, 84)} fill="none" stroke={DIM} strokeWidth="1.8" />
      <path
        d={`M30 126 ${[0, 1, 2]
          .map((n) => 30 + n * 84)
          .map((x) => `H${x} V104 H${x + 16} V126 H${x + 42} V148 H${x + 58} V126`)
          .join(' ')} H290`}
        fill="none"
        stroke={LINE}
        strokeWidth="2"
      />
      <text x="30" y="17" {...label}>桥臂 A</text>
      <text x="30" y="59" {...label}>桥臂 B</text>
      <text x="30" y="168" {...label} fill={LINE}>变压器电压 = A − B</text>
    </>
  ),
  'power-stage': (
    <>
      <path d="M30 88 H290" stroke={DIM} strokeDasharray="4 4" />
      <path d={tankCurrent} fill="none" stroke={LINE} strokeWidth="2" />
      <path d={magnetising} fill="none" stroke={AMBER} strokeWidth="1.8" strokeLinejoin="round" />
      <text x="30" y="28" {...label}>谐振电流</text>
      <text x="30" y="160" {...label} fill={AMBER}>励磁电流</text>
    </>
  ),
  'gate-drive-design': (
    <>
      <path
        d={trace([
          ...Array.from({ length: 21 }, (_, i): [number, number] => [30 + i * 3, 146 - 52 * (1 - Math.exp(-i / 9)) / (1 - Math.exp(-20 / 9))]),
          [170, 94],
          ...Array.from({ length: 31 }, (_, i): [number, number] => [170 + i * 4, 94 - 54 * (1 - Math.exp(-i / 9))]),
        ])}
        fill="none"
        stroke={LINE}
        strokeWidth="2"
      />
      <path d="M90 108 H170" stroke={AMBER} strokeWidth="1.6" />
      <text x="98" y="126" {...label} fill={AMBER}>米勒平台</text>
      <text x="30" y="34" {...label}>栅极电压</text>
    </>
  ),
  'bus-output-caps': (
    <>
      <path d="M30 122 H290" stroke={AMBER} strokeWidth="1.4" strokeDasharray="5 4" />
      <path d={samples(60, (u) => [30 + 260 * u, 150 - 104 * (u < 0.35 ? 1 : Math.sqrt(1 - 1.1 * (u - 0.35)))])} fill="none" stroke={LINE} strokeWidth="2" />
      <path d="M121 36 V150" stroke={DIM} strokeDasharray="4 4" />
      <text x="30" y="36" {...label}>母线电压</text>
      <text x="128" y="42" {...label}>市电断开</text>
      <text x="30" y="140" {...label} fill={AMBER}>最低工作电压</text>
    </>
  ),
  'sync-rect': (
    <>
      <path d="M30 146 H290" stroke={DIM} strokeWidth="1.4" />
      <path d="M30 146 L290 40" stroke={AMBER} strokeWidth="2" />
      <path d={samples(60, (u) => [30 + 260 * u, 146 - 44 * u * u])} fill="none" stroke={LINE} strokeWidth="2" />
      <text x="150" y="66" {...label} fill={AMBER}>二极管</text>
      <text x="222" y="134" {...label}>MOSFET</text>
      <text x="30" y="34" {...label}>损耗</text>
      <text x="216" y="166" {...label}>输出电流 →</text>
    </>
  ),
  'double-pulse-drive': (
    <>
      <path d="M30 60 H50 V34 H150 V60 H190 V34 H230 V60 H290" fill="none" stroke={AMBER} strokeWidth="1.8" />
      <path d="M30 146 H50 L150 96 H190 L230 76 H290" fill="none" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <path d="M150 34 V146 M190 34 V146" stroke={DIM} strokeDasharray="4 4" />
      <text x="30" y="26" {...label} fill={AMBER}>栅极脉冲</text>
      <text x="100" y="164" {...label}>看关断</text>
      <text x="184" y="164" {...label}>看开通</text>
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
      <text x="246" y="34" {...label} fill={AMBER}>平均</text>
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
