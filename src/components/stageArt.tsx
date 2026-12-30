import type { ReactNode } from 'react'
import type { StageId } from '../data/workflow'

/**
 * Process illustrations on an instrument screen. Qualitative only: no values,
 * and deliberately no circuit symbols, so nothing here can be read as a schematic.
 */

const LINE = 'var(--scope-ch1)'
const AMBER = 'var(--scope-ch2)'
const GREEN = 'var(--scope-ch3)'
const DIM = 'var(--scope-dim)'

const label = {
  fontFamily: 'var(--font-mono)',
  fontSize: 11,
  fill: 'var(--oled-muted)',
} as const

/** Measured points inside an upper and lower limit. */
const requirements = (
  <>
    <rect x="30" y="50" width="260" height="70" fill={GREEN} fillOpacity="0.09" />
    <path d="M30 50 H290 M30 120 H290" stroke={GREEN} strokeWidth="1.4" strokeDasharray="5 4" />
    <path d="M30 85 H290" stroke={DIM} />
    <text x="30" y="42" {...label}>上限</text>
    <text x="30" y="135" {...label}>下限</text>
    <path
      d="M44 92 L84 80 L124 88 L164 70 L204 84 L244 76 L276 90"
      fill="none"
      stroke={LINE}
      strokeWidth="1.8"
    />
    {[
      [44, 92], [84, 80], [124, 88], [164, 70], [204, 84], [244, 76], [276, 90],
    ].map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r="3.4" fill="var(--oled-bg)" stroke={LINE} strokeWidth="1.6" />
    ))}
  </>
)

/** Loop gain and phase against log frequency, with the crossover marked. */
const circuitDesign = (
  <>
    <path d="M30 78 H290" stroke={DIM} strokeDasharray="4 4" />
    <text x="34" y="73" {...label}>0 dB</text>
    <path d="M30 26 L236 112 L290 146" fill="none" stroke={LINE} strokeWidth="2" />
    <path d="M30 104 H112 C176 104 206 114 238 134 C258 146 274 150 290 152" fill="none" stroke={AMBER} strokeWidth="1.8" />
    <path d="M154.6 20 V158" stroke={GREEN} strokeOpacity="0.7" strokeDasharray="3 3" />
    <circle cx="154.6" cy="78" r="4" fill="var(--oled-bg)" stroke={GREEN} strokeWidth="1.8" />
    <text x="162" y="68" {...label}>穿越频率</text>
    <text x="254" y="106" {...label} fill={LINE}>增益</text>
    <text x="36" y="118" {...label} fill={AMBER}>相位</text>
  </>
)

/** Safe operating area on log–log axes with an operating point inside it. */
const componentSelection = (
  <>
    <path d="M44 24 V148 H292" fill="none" stroke={DIM} strokeWidth="1.2" />
    <path
      d="M56 92 L100 42 H168 L236 98 V148 H56 Z"
      fill={LINE}
      fillOpacity="0.1"
      stroke="none"
    />
    <path d="M56 92 L100 42 H168 L236 98 V148" fill="none" stroke={LINE} strokeWidth="2" />
    <path d="M70 100 L102 64 H152 L200 104 V148" fill="none" stroke={AMBER} strokeWidth="1.5" strokeDasharray="5 4" />
    <circle cx="112" cy="96" r="4.5" fill={GREEN} />
    <text x="122" y="100" {...label}>工作点</text>
    <text x="194" y="132" {...label} fill={AMBER} textAnchor="end">降额线</text>
    <text x="242" y="96" {...label}>器件极限</text>
    <text x="268" y="164" {...label}>电压</text>
    <text x="16" y="34" {...label}>电流</text>
  </>
)

/** Drawing-set structure: a cover sheet and its functional pages. */
const schematic = (
  <>
    {[
      { x: 126, y: 18, t: '系统框图', c: LINE },
      { x: 26, y: 98, t: '功率级', c: DIM },
      { x: 126, y: 98, t: '驱动与保护', c: DIM },
      { x: 226, y: 98, t: '控制与接口', c: DIM },
    ].map(({ x, y, t, c }) => (
      <g key={t}>
        <rect x={x} y={y} width="68" height="50" rx="2" fill="var(--oled-surface)" stroke={c} strokeWidth="1.4" />
        <path d={`M${x + 8} ${y + 14} H${x + 44} M${x + 8} ${y + 22} H${x + 34}`} stroke={DIM} strokeWidth="1.4" />
        <rect x={x + 42} y={y + 38} width="26" height="12" fill="none" stroke={DIM} />
        <text x={x + 34} y={y + 64} {...label} textAnchor="middle">{t}</text>
      </g>
    ))}
    <path d="M160 86 V90 M60 98 V90 H260 V98 M160 90 V98" fill="none" stroke={AMBER} strokeWidth="1.4" />
  </>
)

/** Exploded copper layers joined by vias. */
const pcbLayout = (
  <>
    {[
      { y: 26, c: LINE, t: '功率' },
      { y: 58, c: GREEN, t: '返回平面' },
      { y: 90, c: AMBER, t: '信号' },
      { y: 122, c: LINE, t: '功率' },
    ].map(({ y, c, t }, i) => (
      <g key={y}>
        <path
          d={`M44 ${y + 22} L98 ${y} H238 L184 ${y + 22} Z`}
          fill="var(--oled-surface)"
          fillOpacity="0.88"
          stroke={c}
          strokeWidth="1.5"
        />
        {i === 0 ? (
          <path d="M78 42 L102 32 H140 L116 42 Z M134 42 L158 32 H206 L182 42 Z" fill={LINE} fillOpacity="0.28" stroke={LINE} />
        ) : null}
        {i === 2 ? (
          <path d="M78 107 H112 L130 98 H200 M92 103 H106 L118 97" fill="none" stroke={AMBER} strokeWidth="1.2" />
        ) : null}
        <text x="248" y={y + 14} {...label}>{t}</text>
      </g>
    ))}
    <path d="M124 38 V132 M170 38 V132" stroke="var(--oled-muted)" strokeWidth="1.6" strokeDasharray="2 3" />
  </>
)

/** Bus voltage raised in steps, with a check held at each step. */
const bringUp = (
  <>
    <path d="M30 150 H292" stroke={DIM} />
    <path d="M30 34 H292" stroke={AMBER} strokeWidth="1.2" strokeDasharray="5 4" />
    <text x="30" y="27" {...label} fill={AMBER}>额定母线</text>
    <path
      d="M30 150 H58 V126 H108 V100 H158 V72 H208 V34 H292"
      fill="none"
      stroke={LINE}
      strokeWidth="2.2"
    />
    {[
      [83, 126], [133, 100], [183, 72], [250, 34],
    ].map(([x, y]) => (
      <g key={x}>
        <circle cx={x} cy={y} r="8" fill="var(--oled-bg)" stroke={GREEN} strokeWidth="1.5" />
        <path d={`M${x - 3.5} ${y} l2.6 2.8 l4.6 -5.4`} fill="none" stroke={GREEN} strokeWidth="1.7" />
      </g>
    ))}
    <text x="240" y="163" {...label}>时间</text>
  </>
)

/** One captured switching edge with cursors. */
const validation = (
  <>
    <path d="M24 132 H78 L104 50 L112 24 L120 66 L128 40 L136 58 L144 46 L152 54 L160 50 H296" fill="none" stroke={AMBER} strokeWidth="1.9" strokeLinejoin="round" />
    <path d="M24 74 H66 L76 108 H110 L124 146 H296" fill="none" stroke={LINE} strokeWidth="1.9" />
    <path d="M78 16 V156 M160 16 V156" stroke={GREEN} strokeOpacity="0.7" strokeDasharray="4 3" />
    <path d="M78 156 H160" stroke={GREEN} strokeWidth="1.2" />
    <text x="119" y="170" {...label} textAnchor="middle">测量窗口</text>
    <path d="M176 24 H296" stroke={DIM} strokeDasharray="4 4" />
    <text x="228" y="19" {...label}>峰值</text>
  </>
)

/** Production distribution between specification limits. */
const production = (
  <>
    <path d="M24 146 H296" stroke={DIM} />
    {[4, 11, 26, 49, 76, 96, 102, 90, 66, 40, 20, 9, 3].map((h, i) => (
      <rect key={i} x={79 + i * 13} y={146 - h} width="10" height={h} fill={LINE} fillOpacity="0.24" />
    ))}
    <path
      d="M52 145 C104 144 122 44 160 44 C198 44 216 144 268 145"
      fill="none"
      stroke={LINE}
      strokeWidth="2"
    />
    <path d="M52 28 V146 M268 28 V146" stroke={AMBER} strokeWidth="1.5" strokeDasharray="5 4" />
    <text x="52" y="22" {...label} fill={AMBER} textAnchor="middle">下限</text>
    <text x="268" y="22" {...label} fill={AMBER} textAnchor="middle">上限</text>
    <path d="M160 44 V146" stroke={GREEN} strokeOpacity="0.7" strokeDasharray="3 3" />
    <text x="160" y="36" {...label} textAnchor="middle">均值</text>
  </>
)

const ART: Record<StageId, ReactNode> = {
  requirements,
  'circuit-design': circuitDesign,
  'component-selection': componentSelection,
  schematic,
  'pcb-layout': pcbLayout,
  'bring-up': bringUp,
  validation,
  production,
}

export function StageArt({ id, className }: { id: StageId; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 320 176" aria-hidden="true">
      {ART[id]}
    </svg>
  )
}
