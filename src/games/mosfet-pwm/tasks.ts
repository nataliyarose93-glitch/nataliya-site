/**
 * The three calculations of level 4: their numbers, the slips they invite, and the help after a miss. No
 * React here. `sim/mosfet-pwm/tasks.test.ts` works each of them out with the formula and tries every slip.
 *
 * Task numbers are in the units on the screen: µH, µs, kHz, mW, µJ. There µs ÷ µH leaves plain ampere, and
 * µJ × kHz gives mW.
 */
import { close, digits, slipOf, type Judgement, type Problem } from '../kit/problem.ts'
import { celsius, COIL_VOLTS as V, DUTY, FASTEST, HOT, ripple, SLOWEST, SUPPLY, troubleOf, type Site } from './physics.ts'

const LAMP = SUPPLY - V
const kilo = 1e3
const micro = 1e-6

/** The picture stops at these speeds, in kHz. A wrong answer can lie far beyond, and then the text says so. */
export const DRAWN = { slow: SLOWEST / 2 / kilo, fast: (FASTEST * 1.2) / kilo }
const beyond = (speed: number) =>
  speed < DRAWN.slow ? `画面最慢只画到 ${DRAWN.slow} kHz。` : speed > DRAWN.fast ? `画面最快只画到 ${DRAWN.fast} kHz。` : ''

/* —— 1: how far the current climbs —— */

export type Climb = { micros: number; coil: number }
export const CLIMBS: Climb[] = [
  { coil: 10, micros: 1.2 },
  { coil: 20, micros: 1.2 },
  { coil: 10, micros: 0.9 },
  { coil: 8, micros: 1.6 },
  { coil: 20, micros: 2 },
  { coil: 10, micros: 1.5 },
  { coil: 20, micros: 2.6 },
]
export const climbOf = ({ coil, micros }: Climb) => (V * micros) / coil
export const climbSpeed = ({ micros }: Climb) => DUTY / (micros * micro)

const climbSlips = ({ coil, micros }: Climb) => [
  { value: (SUPPLY * micros) / coil, title: '用成了电池的 12 V', text: `线圈一头是 12 V，另一头是 ${LAMP} V。它只扛中间的差。` },
  { value: (LAMP * micros) / coil, title: `用成了小灯的 ${LAMP} V`, text: `线圈一头是 12 V，另一头是 ${LAMP} V。它扛的是中间的差。` },
  { value: V * micros, title: '忘了除以电感', text: '线圈越大，电流爬得越慢，所以要除以电感。' },
  { value: micros / coil, title: '忘了乘电压', text: '推着电流往上爬的，是线圈扛的电压。' },
  { value: V * micros * coil, title: '电感该除，不是乘', text: '线圈越大，电流爬得越慢。' },
  { value: coil / (V * micros), title: '上下放反了', text: '接通越久，爬得越高，时间在上面。线圈越大，爬得越慢，电感在下面。' },
]

export function judgeClimb(task: Climb, { climb }: Record<string, number>): Judgement {
  const right = climbOf(task)
  if (close(climb, right)) return { kind: 'right', text: `7 × ${task.micros} ÷ ${task.coil} = ${digits(right)}。波形正好顶到你算的线。` }
  if (close(climb, right * 1000)) return { kind: 'near', text: '数字对了，单位再看一眼：1 A = 1000 mA。' }
  if (close(climb, right, 0.08)) return { kind: 'near', text: '差一点点。多留一位小数，再填一次。' }
  const slip = slipOf(climb, climbSlips(task))
  const seen = `虚线是你算的 ${digits(climb)} A，电流其实爬了 ${digits(right)} A。`
  return {
    kind: 'wrong',
    ask: 'climb',
    title: slip?.title ?? (climb > right ? '算高了' : '算低了'),
    text: seen + (slip?.text ?? '线圈扛的电压、接通时间、电感，一个一个对一遍。'),
  }
}

export const CLIMB: Omit<Problem<Climb>, 'formula'> = {
  question: '换了线圈，每次接通，电流爬高多少？',
  tasks: CLIMBS,
  given: ({ coil, micros }) => [
    { what: '电池', value: `${SUPPLY} V` },
    { what: '小灯', value: `${LAMP} V` },
    { what: '线圈', value: `${coil} µH` },
    { what: '接通', value: `${micros} µs` },
  ],
  asks: [
    {
      id: 'climb',
      label: '爬高 ΔI',
      unit: 'A',
      help: [
        () => `先找 V：线圈扛着 ${SUPPLY} − ${LAMP} = ${V} V。`,
        () => '接通越久，爬得越高，时间在上面。线圈越大，爬得越慢，电感在下面。',
        () => `照样子做：12 µH，接通 2.8 µs，就是 ${V} × 2.8 ÷ 12 ≈ 1.6 A。`,
      ],
    },
  ],
  judge: judgeClimb,
  button: '通电看看',
}

/* —— 2: how fast the switch may go —— */

/** `most` is the heat that brings the chip to the limit, `hold` its share while it just conducts, in mW. */
export type Heat = { most: number; hold: number; cycle: number }
export const HEATS: Heat[] = [
  { most: 100, hold: 30, cycle: 0.2 },
  { most: 120, hold: 30, cycle: 0.15 },
  { most: 100, hold: 40, cycle: 0.15 },
  { most: 120, hold: 40, cycle: 0.16 },
  { most: 90, hold: 30, cycle: 0.25 },
  { most: 120, hold: 30, cycle: 0.2 },
  { most: 100, hold: 30, cycle: 0.25 },
]
export const fastest = ({ most, hold, cycle }: Heat) => (most - hold) / cycle
/** The coil is large enough that its ripple stays out of this. */
export const heatSite = ({ most, hold, cycle }: Heat): Site => ({
  henries: 24e-6,
  room: HOT - most / 5,
  chip: { hold: hold / 1e3, perCycle: cycle * micro },
})

const heatSlips = ({ most, hold, cycle }: Heat) => [
  { value: most / cycle, title: '忘了通着的热', text: `管子通着就有 ${hold} mW。先减掉它，剩下的才能留给切换。` },
  { value: (most + hold) / cycle, title: '通着的热该减，不是加', text: `一共只能有 ${most} mW，通着已经用掉了 ${hold} mW。` },
  { value: hold / cycle, title: '用成了通着的热', text: `切换能用的，是 ${most} mW 里减掉 ${hold} mW 以后剩下的。` },
  { value: (most - hold) * cycle, title: '该除，不是乘', text: '每个周期的热越多，每秒能切换的次数就越少。' },
]

export function judgeHeat(task: Heat, { speed }: Record<string, number>): Judgement {
  const right = fastest(task)
  const { most, hold, cycle } = task
  if (close(speed, right, 0.02))
    return { kind: 'right', text: `(${most} − ${hold}) ÷ ${cycle} = ${digits(right)}。管子正好 ${HOT} °C，再快就超了。真的设计要留余量。` }
  if (close(speed, right * kilo) || close(speed, right / kilo)) return { kind: 'near', text: '数字对了，单位再看一眼：1 kHz 是每秒一千次。' }
  if (close(speed, right, 0.04)) return { kind: 'near', text: '差一点点。再除一次，算准一些。' }
  const slip = slipOf(speed, heatSlips(task))
  const degrees = Math.round(celsius(speed * kilo, heatSite(task)))
  const seen =
    (degrees > 150 ? `按 ${digits(speed)} kHz，管子早就烧坏了。`
    : degrees > HOT ? `按 ${digits(speed)} kHz，管子到了 ${degrees} °C，太热了，真的会慢慢烧坏。`
    : `按 ${digits(speed)} kHz，管子才 ${degrees} °C，还能更快。`) + beyond(speed)
  return {
    kind: 'wrong',
    ask: 'speed',
    title: slip?.title ?? (speed > right ? '太快了' : '还能更快'),
    text: seen + (slip?.text ?? '先看还剩多少热能留给切换，再除以每个周期的热。'),
  }
}

export const HEAT: Omit<Problem<Heat>, 'formula'> = {
  question: `换了管子，最快能开多快，刚好 ${HOT} °C？`,
  tasks: HEATS,
  given: ({ most, hold, cycle }) => [
    { what: `到 ${HOT} °C 最多发热`, value: `${most} mW` },
    { what: '通着的热', value: `${hold} mW` },
    { what: '每个周期', value: `${cycle} µJ` },
  ],
  asks: [
    {
      id: 'speed',
      label: '频率 f',
      unit: 'kHz',
      help: [
        () => '管子通着也在热。先减掉这一份，剩下的 P 才留给切换。',
        () => 'P = E × f，反过来就是 f = P ÷ E。mW ÷ µJ 正好是 kHz。',
        () => '照样子做：(125 − 33) mW ÷ 0.124 µJ ≈ 742 kHz。',
      ],
    },
  ],
  judge: judgeHeat,
  button: '通电看看',
}

/* —— 3: a whole design —— */

/** `limit` in A. The box is so warm that a speed a quarter above the slowest still passes. */
export type Design = { coil: number; limit: number; room: number }
export const DESIGNS: Design[] = [
  { coil: 21, limit: 0.6, room: 51 },
  { coil: 21, limit: 0.4, room: 47 },
  { coil: 28, limit: 0.5, room: 52 },
  { coil: 7, limit: 0.6, room: 36 },
  { coil: 14, limit: 0.4, room: 42 },
  { coil: 21, limit: 0.5, room: 50 },
  { coil: 28, limit: 0.4, room: 50 },
]
export const longestOn = ({ coil, limit }: Design) => (limit * coil) / V
/** The whole cycle for an on-time, µs, and the speed that belongs to it, kHz. */
export const cycleOf = (on: number) => on / DUTY
export const speedFor = (on: number) => kilo / cycleOf(on)
export const designSite = ({ coil, limit, room }: Design): Site => ({ henries: coil * micro, room, ripple: limit })
/** The fastest speed that is not too hot, kHz, in steps of 10. */
export function hottestSpeed(task: Design) {
  let f = Math.ceil(speedFor(longestOn(task)) / 10) * 10
  while (troubleOf((f + 10) * kilo, designSite(task)) !== 'hot') f += 10
  return f
}

const onSlips = ({ coil, limit }: Design) => [
  { value: (limit * coil) / SUPPLY, title: '用成了电池的 12 V', text: `线圈扛的是 ${SUPPLY} − ${LAMP} = ${V} V。` },
  { value: (limit * coil) / LAMP, title: `用成了小灯的 ${LAMP} V`, text: `线圈扛的是 ${SUPPLY} − ${LAMP} = ${V} V。` },
  { value: coil / V, title: '忘了起伏的上限', text: `电流最多爬 ${limit} A，不是 1 A。` },
  { value: V / (limit * coil), title: '上下放反了', text: '线圈越大，爬得越慢，就能接通更久。电感在上面。' },
  { value: limit * coil * V, title: '电压该除，不是乘', text: '电压越高，爬得越快，能接通的时间就越短。' },
]
const speedSlips = (on: number) => [
  { value: kilo / on, title: '把接通时间当成了整个周期', text: '接通只占一个周期的 5/12，后面还有断开的那一段。' },
  { value: (kilo * (1 - DUTY)) / on, title: '用成了断开的 7/12', text: '接通占的是 5/12：灯的 5 V ÷ 电池的 12 V。' },
  { value: kilo / (on * DUTY), title: '5/12 用反了', text: '整个周期比接通的那一段长，所以要除以 5/12。' },
]

export function judgeDesign(task: Design, { on, speed }: Record<string, number>): Judgement {
  const longest = longestOn(task)
  const slowest = speedFor(longest)
  const site = designSite(task)
  const f = speed * kilo
  const climb = ripple(f, site.henries).toFixed(2)
  const degrees = Math.round(celsius(f, site))
  const trouble = troubleOf(f, site)
  const seen =
    (trouble === 'ripple' ? `按 ${digits(speed)} kHz，电流爬高 ${climb} A，超过 ${task.limit} A，真的线圈可能饱和，把管子烧坏。`
    : trouble === 'hot' ? (degrees > 150 ? `按 ${digits(speed)} kHz，管子早就烧坏了。` : `按 ${digits(speed)} kHz，管子到了 ${degrees} °C，太热了，真的会慢慢烧坏。`)
    : '') + beyond(speed)

  if (!close(on, longest)) {
    if (close(on, longest * kilo) || close(on, longest / kilo)) return { kind: 'near', text: '接通时间的数字对了，单位是 µs，再看一眼。' }
    if (!trouble && on < longest && close(speed, speedFor(on))) return { kind: 'near', text: '这样也能用。可是题目问最多能接通多久，再长一点试试。' }
    const slip = slipOf(on, onSlips(task))
    return {
      kind: 'wrong',
      ask: 'on',
      title: slip?.title ?? (on > longest ? '接通太久了' : '接通还能更久'),
      text: seen + (slip?.text ?? `接通 ${digits(on)} µs，电流爬 ${digits((V * on) / task.coil)} A。上限是 ${task.limit} A。`),
    }
  }
  if (close(speed, slowest * kilo) || close(speed, slowest / kilo)) return { kind: 'near', text: '数字对了，单位再看一眼：1 ÷ 1 µs = 1000 kHz。' }
  if (trouble === 'ripple' && close(speed, slowest, 0.05)) return { kind: 'near', text: '差一点点。这是最慢的频率，取整要往快的那边取。' }
  if (!trouble) {
    return {
      kind: 'right',
      text: `起伏 ${climb} A，管子 ${degrees} °C，都没超。最慢约 ${digits(slowest)} kHz，最快约 ${hottestSpeed(task)} kHz，你选了 ${digits(speed)} kHz。${speed < slowest * 1.1 ? '刚好压线，真的设计要留余量。' : ''}`,
    }
  }
  const slip = slipOf(speed, speedSlips(longest))
  return {
    kind: 'wrong',
    ask: 'speed',
    title: slip?.title ?? (trouble === 'ripple' ? '开关太慢' : '开关太快'),
    text: seen + (slip?.text ?? (trouble === 'ripple' ? '接通时间算对了，再从它算出整个周期。' : '算出来的已经够稳了，再快只会更热。')),
  }
}

export const DESIGN: Omit<Problem<Design>, 'formula'> = {
  question: '每次最多接通多久？频率取多少？',
  tasks: DESIGNS,
  given: ({ coil, limit, room }) => [
    { what: '线圈', from: '12', value: `${coil} µH` },
    { what: '机箱里', from: '40', value: `${room} °C` },
    { what: '起伏最多', value: `${limit} A` },
  ],
  asks: [
    {
      id: 'on',
      label: '最多接通 t',
      unit: 'µs',
      help: [
        () => `ΔI、L 都给了，线圈扛着 ${V} V。从 ΔI = V × t ÷ L 反过来算 t。`,
        () => '反过来就是 t = ΔI × L ÷ V。',
        () => `照样子做：12 µH，最多 0.5 A，t = 0.5 × 12 ÷ ${V} ≈ 0.86 µs。`,
      ],
    },
    {
      id: 'speed',
      label: '频率 f',
      unit: 'kHz',
      help: [
        () => '接通只占一个周期的 5/12，整个周期更长。先算周期，再算频率。',
        () => '周期 = t ÷ 5 × 12，f = 1 ÷ 周期。1 ÷ 1 µs = 1000 kHz。',
        () => '照样子做：0.86 ÷ 5 × 12 ≈ 2.06 µs，1000 ÷ 2.06 ≈ 485 kHz，往快的那边取整。',
      ],
    },
  ],
  recall: true,
  judge: judgeDesign,
  button: '通电',
}
