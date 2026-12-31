import { Bench } from '../kit/Bench'
import type { Lane } from '../kit/lanes'
import { Scope } from '../kit/Scope'
import { Span, Tag } from '../kit/Tag'
import { Circuit } from './Circuit'
import { AMPS, celsius, CHANGE_TIME, FIRST, SUPPLY } from './physics'

const SPAN = 12e-9
const FROM = 2.5e-9
const PEAK = FROM + CHANGE_TIME / 2
const TO = FROM + CHANGE_TIME
const WATTS = SUPPLY * AMPS

/** Turning on into a coil: the current comes first and the voltage goes after it, so the heat is a triangle. */
const LANES: Lane[] = [
  {
    id: 'volts',
    title: '管子扛的电压',
    note: `${SUPPLY} V → 0`,
    no: 1,
    share: 1,
    y: [0, 1.1],
    traces: [{ tone: 'on', lines: [[[0, 1], [PEAK, 1], [TO, 0], [SPAN, 0]]] }],
  },
  {
    id: 'amps',
    title: '管子的电流',
    note: `0 → ${AMPS} A`,
    no: 1,
    share: 1,
    y: [0, 1.1],
    traces: [{ tone: 'on', lines: [[[0, 0], [FROM, 0], [PEAK, 1], [SPAN, 1]]] }],
  },
  {
    id: 'watts',
    title: '热 = 电压 × 电流',
    note: `最高 ${WATTS} W`,
    no: 3,
    share: 1.7,
    y: [0, 1.1],
    traces: [{ tone: 'heat', lines: [[[0, 0], [FROM, 0], [PEAK, 1], [TO, 0], [SPAN, 0]]], fill: 0 }],
  },
]

/** One change-over of the upper switch, enlarged. `area` marks the heat it leaves. */
export function Zoom({ f, area }: { f: number; area: boolean }) {
  return (
    <div className="g-stage s-stage">
      <Bench state="放大看：上管正在接通" tone="on">
        <Circuit on amps={AMPS} charge={0} drop={0.12} celsius={celsius(f, FIRST)} coil={1} henries={FIRST.henries} mood="happy" />
      </Bench>
      <Scope
        span={SPAN}
        lanes={LANES}
        columns={[{ from: FROM, to: TO }]}
        summary="放大一次切换：电流先升到 1 安，电压再降到 0，两样同时有的时候，热最高 12 瓦"
        foot={`切换一次约 ${CHANGE_TIME * 1e9} ns，放大了一千多倍`}
        overlay={(px, py) =>
          area ? (
            <>
              <Tag at={[px(PEAK), py('watts', 0.36)]} text="热" now />
              <Span from={[px(TO) + 14, py('watts', 0)]} to={[px(TO) + 14, py('watts', 1)]} />
              <text className="s-text" x={px(TO) + 22} y={py('watts', 0.45)}>{WATTS} W</text>
            </>
          ) : null
        }
      />
    </div>
  )
}
