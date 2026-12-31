import { Explain, type ExplainStep } from '../kit/Explain'
import { Span, Tag } from '../kit/Tag'
import type { Term } from '../kit/Terms'
import { AT, PINS } from './board'
import {
  AMPS, celsius, COIL_VOLTS, CYCLE_ENERGY, FIRST, heatParts, onTime, OVERLAP_ENERGY, ripple, SLOWEST, stretches, SUPPLY,
} from './physics'
import { Scene, showAmps, type Marks } from './Scene'
import { Zoom } from './Zoom'

const V = COIL_VOLTS
const LAMP = SUPPLY - V
const COIL = FIRST.henries * 1e6
type Shown = { known: (symbol: string) => boolean; now: (symbol: string) => boolean }

/* —— Why the current climbs —— */

/** The waveform of the first round, before the player sped it up. Its climb is the longest. */
const SLOW = { on: onTime(SLOWEST) * 1e6, rise: ripple(SLOWEST, FIRST.henries), rate: V / COIL }
const HALVED = { f: 2 * SLOWEST, on: SLOW.on / 2, rise: ripple(2 * SLOWEST, FIRST.henries) }

export const climbTerms = (values?: { rise: string; volts: string; on: string; coil: string }): Term[] => [
  { symbol: 'ΔI', name: '爬高', value: values?.rise },
  { op: '=', symbol: 'V', name: '线圈的电压', value: values?.volts },
  { op: '×', symbol: 't', name: '接通时间', value: values?.on },
  { op: '÷', symbol: 'L', name: '电感', value: values?.coil },
]

/** The formula with what the circuit does at this speed. */
export const climbValues = (f: number) =>
  climbTerms({ rise: showAmps(ripple(f, FIRST.henries)), volts: `${V} V`, on: `${(onTime(f) * 1e6).toFixed(2)} µs`, coil: `${COIL} µH` })

const CLIMB_STEPS: ExplainStep[] = [
  {
    text: `上管通的时候，线圈一头是 ${SUPPLY} V，另一头是 ${LAMP} V。它自己扛着中间的 ${V} V。`,
    fine: 'V 是电压，课本上也写 U。',
    adds: ['V'],
  },
  {
    text: `这个电压推着电流往上爬。${COIL} µH 的意思是：扛 ${COIL} V，电流每微秒爬 1 A。现在只有 ${V} V，每微秒爬 ${V} ÷ ${COIL} ≈ ${SLOW.rate.toFixed(2)} A。`,
    adds: ['L'],
  },
  {
    text: `这次接通了 ${SLOW.on.toFixed(1)} µs，一共爬高 ${V} × ${SLOW.on.toFixed(1)} ÷ ${COIL} ≈ ${SLOW.rise.toFixed(1)} A。工程师叫它“纹波”，写成 ΔI。Δ 就是“变了多少”。`,
    fine: '单位：伏 × 微秒 ÷ 微亨 = 安。电压不变、线圈没饱和时才成立。',
    adds: ['t', 'ΔI'],
  },
  {
    text: '接通占一个周期的 5/12，因为灯要 12 V 里的 5 V，第 1 关讲过。开关快一倍，周期短一半，接通也短一半，所以爬高少一半。',
    fine: '一个周期 = 1 ÷ 频率。1 µs 一个周期，就是 1000 kHz。',
  },
]

function climbMarks(step: number, { known, now }: Shown): Marks {
  const f = step === 3 ? HALVED.f : SLOWEST
  const rise = step === 3 ? HALVED.rise : SLOW.rise
  const [low, top] = [AMPS - rise / 2, AMPS + rise / 2]
  const on = stretches(f).filter((s) => s.on)[1]
  const [left, right] = PINS.coil.map(([x]) => x)
  const over = AT.coil[1] - 27
  return {
    circuit: (
      <>
        {known('V') ? (
          <>
            <Span from={[left, over]} to={[right, over]} />
            <Tag at={[AT.coil[0] + 22, over - 15]} text={`V = ${SUPPLY} − ${LAMP} = ${V} V`} now={now('V')} />
          </>
        ) : null}
        {known('L') ? <Tag at={[AT.coil[0] - 41, AT.coil[1] + 37]} text="L" now={now('L')} /> : null}
      </>
    ),
    scope: (px, py) => {
      const x = px(on.to) + 9
      return (
        <>
          {step === 1 ? (
            <>
              <path className="pwm-slope" d={`M${px(on.from)} ${py('current', low)}H${px(on.from + 1e-6)}V${py('current', low + SLOW.rate)}`} />
              <text className="s-text" x={px(on.from + 1e-6) + 5} y={py('current', low + 0.08)}>1 µs 爬 {SLOW.rate.toFixed(2)} A</text>
            </>
          ) : null}
          {known('t') ? (
            <>
              <Tag at={[px((on.from + on.to) / 2), py('switch', 0.5)]} text="t" now={now('t') || step === 3} />
              <Span from={[x, py('current', low)]} to={[x, py('current', top)]} />
              <Tag at={[x + 19, py('current', AMPS)]} text="ΔI" now={now('ΔI') || step === 3} />
            </>
          ) : null}
        </>
      )
    },
  }
}

type WhyProps = { live: boolean; onDone: () => void; again?: boolean }

export function WhyClimb({ live, onDone, again }: WhyProps) {
  return (
    <Explain
      steps={CLIMB_STEPS}
      formula={(step) => {
        const { rise, on } = step === 3 ? HALVED : SLOW
        return climbTerms({ rise: `${rise.toFixed(1)} A`, volts: `${V} V`, on: `${on.toFixed(1)} µs`, coil: `${COIL} µH` })
      }}
      done="我来算"
      onDone={onDone}
      again={again}
    >
      {(step, shown) => {
        const f = step === 3 ? HALVED.f : SLOWEST
        return (
          <Scene
            key={f}
            f={f}
            site={FIRST}
            live={live}
            ghost={{ f: SLOWEST, henries: FIRST.henries, name: '原来' }}
            loop={step < 3 ? stretches(f).filter((s) => s.on)[1] : undefined}
            marks={climbMarks(step, shown)}
          />
        )
      }}
    </Explain>
  )
}

/* —— Why the switch gets hot —— */

const MICRO = 1e6
const CYCLE = (CYCLE_ENERGY * MICRO).toFixed(3)

export const heatTerms = (values?: { heat: string; cycle: string; speed: string }): Term[] => [
  { symbol: 'P', name: '切换的热', value: values?.heat },
  { op: '=', symbol: 'E', name: '每个周期的热', value: values?.cycle },
  { op: '×', symbol: 'f', name: '频率', value: values?.speed },
]

/** `f` is the speed the player has just chosen. */
export function WhyHot({ f, live, onDone, again }: WhyProps & { f: number }) {
  const speed = (f / 1e3).toFixed(0)
  const { part, hold } = heatParts(f)
  const total = part + hold
  const steps: ExplainStep[] = [
    { text: '管子切换要花一点时间。这一小会儿，它扛着电压，又流着电流。热 = 电压 × 电流，第 1 关讲过。' },
    {
      text: `热画出来是三角形，面积就是热量，要打对折。一开一关共 14 ns：½ × ${SUPPLY} V × ${AMPS} A × 14 ns = ${(OVERLAP_ENERGY * MICRO).toFixed(3)} µJ。加上零碎的，每个周期约 ${CYCLE} µJ。`,
      fine: '1 瓦热 1 秒，是 1 焦（J），所以瓦 × 秒 = 焦。零碎的，主要是给管子自带的小电容充放电。',
      adds: ['E'],
    },
    {
      text: `你选了 ${speed} kHz，每个周期都热一份：${CYCLE} × ${speed} ≈ ${part} mW。工程师叫它“开关损耗”。`,
      fine: '瓦，就是每秒多少焦，所以微焦 × 千赫 = 毫瓦。每个周期的热一样多，才能这样乘。',
      adds: ['f', 'P'],
    },
    {
      text: `管子通着，也有 ${hold} mW，跟快慢几乎无关。一共 ${total} mW，本例每 10 mW 升 2 °C。机箱里 ${FIRST.room} °C，管子就到了 ${celsius(f, FIRST).toFixed(0)} °C。`,
    },
  ]
  return (
    <Explain
      steps={steps}
      formula={() => heatTerms({ heat: `${part} mW`, cycle: `${CYCLE} µJ`, speed: `${speed} kHz` })}
      done="我来算"
      onDone={onDone}
      again={again}
    >
      {(step, { known, now }) =>
        step < 2 ? (
          <Zoom f={f} area={step === 1} />
        ) : (
          <Scene
            f={f}
            site={FIRST}
            live={live}
            limits
            marks={{
              circuit: step === 3 ? <Tag at={[104, 147]} text="P + 通着的热" now /> : null,
              scope: (px, py) => {
                const on = stretches(f).filter((s) => s.on)[Math.floor(stretches(f).length / 4)]
                const end = on.from + 1 / f
                return (
                  <>
                    <Span from={[px(on.from), py('heat', 1)]} to={[px(end), py('heat', 1)]} />
                    <Tag at={[(px(on.from) + px(end)) / 2, py('heat', 0.5)]} text="E" now={now('E') || known('f')} />
                  </>
                )
              },
            }}
          />
        )
      }
    </Explain>
  )
}
