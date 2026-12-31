/** What a loss card says: what happened, what it would do to a real supply, and which way to turn which knob. No React here. */
import { cycleOf } from '../llc/cycle.ts'
import { VOUT } from '../llc/physics.ts'
import { CLEAR, HIGH, LOW, lineAbove, tooLow, voltsAt } from '../llc/tasks.ts'
import { CHIP, crossed, idleAmps, type Design, type Job, type Outcome, type Trouble } from './tasks.ts'

export type Knob = 'ratio' | 'lm'
export type Advice = { knob: Knob; way: 'less' | 'more' }
export const ROOM = Math.round((CLEAR - 1) * 100)
export const kilo = (f: number) => (f / 1e3).toFixed(0)
export const micro = (l: number) => (l * 1e6).toFixed(0)
export const turnsText = (ratio: number) => String(ratio)
/** Both round away from the limit, so that a miss never looks like a pass. */
const up = (x: number) => (Math.ceil(x * 10 - 1e-6) / 10).toFixed(1)
const down = (x: number) => (Math.floor(x * 10 + 1e-6) / 10).toFixed(1)
/** How far above the dangerous side, in words that never sound better than it is. */
export const above = (f: number, edge: number) => {
  const percent = Math.floor((f / edge - 1) * 100)
  return percent < 1 ? '不到 1%' : ` ${percent}%`
}
/** Turns that bring the normal day to the natural frequency. */
export const wanted = (day: number) => day / VOUT
/** Further off than this and no coil makes up for it: too many turns need more than the hill gives, too few leave too much at night. */
const [ABOVE, BELOW] = [0.4, 0.8]

export function adviceFor(trouble: Trouble, { ratio }: Design, job: Job, knobs: Knob[]): Advice {
  const turn: Advice = { knob: 'ratio', way: trouble === 'high' ? 'more' : 'less' }
  const coil: Advice = { knob: 'lm', way: trouble === 'hot' ? 'more' : 'less' }
  if (knobs.length === 1) return knobs[0] === 'ratio' ? turn : coil
  // The turns come first where they are what is wrong. More of them never help in an outage.
  const off = ratio - wanted(job.day)
  return trouble === 'high' ? (off < -BELOW ? turn : coil) : off > ABOVE ? turn : coil
}

const say = ({ knob, way }: Advice, job: Job, both: boolean) =>
  knob === 'lm' ? `换${way === 'less' ? '小' : '大'}一点的励磁电感。`
  : `${both ? `先看匝比：平时 ${job.day} ÷ ${VOUT} ≈ ${wanted(job.day).toFixed(1)}。` : ''}左边${way === 'less' ? '少' : '多'}绕几圈。`

export function failureOf(trouble: Trouble, o: Outcome, design: Design, job: Job, knobs: Knob[]) {
  const fix = say(adviceFor(trouble, design, job, knobs), job, knobs.length > 1)
  const { outage, day, night, edge } = o
  const card: Record<Trouble, () => { title: string; hint: string }> = {
    over: () => {
      if (crossed(outage)) return {
        title: '翻过山顶，管子炸了',
        hint: `停电时，低于 ${lineAbove(outage.f, edge)} kHz 就危险，芯片却降到了 ${kilo(outage.f)} kHz。真机上，上下两只管子像短路一样，可能当场炸裂伤人。${fix}`,
      }
      const volts = voltsAt(outage)
      return {
        title: `${volts < LOW ? '山太矮，' : ''}电压没拉到 0`,
        hint: `停电时${volts < LOW ? `，芯片降到了最低 ${kilo(CHIP.fMin)} kHz，输出还是只有 ${down(volts)} V` : `，${tooLow(outage.f, edge)}`}。断开时线圈里的电流不够，开关还有 ${cycleOf(outage).left.toFixed(0)} V 就接通，每次都白白发热。再往左还会翻过山顶，真机上管子可能当场炸裂伤人。${fix}`,
      }
    },
    low: () => ({
      title: '输出撑不住，基站断电',
      hint: `停电时，芯片最低只能到 ${kilo(CHIP.fMin)} kHz，输出只有 ${down(voltsAt(outage))} V。${fix}真机停下以后，母线上往往还有两三百伏，不能碰。`,
    }),
    near: () => ({
      title: '停电时离危险区太近',
      hint: `芯片停在 ${kilo(outage.f)} kHz，只高出${above(outage.f, edge)}，本例要留 ${ROOM}%。真机的母线可能更低，用电可能更多，零件也有误差，一翻过去管子就可能炸裂。${fix}`,
    }),
    hot: () => ({
      title: '平时太费电',
      hint: `平时有 ${up(idleAmps(day))} A 只在左边来回空跑，本例最多 ${job.idle} A。线圈和管子整天白白发热，电流越大越热。${fix}`,
    }),
    high: () => ({
      title: '深夜输出太高',
      hint: `深夜母线升到 ${night.vbus} V，芯片最高只能到 ${kilo(CHIP.fMax)} kHz，输出还有 ${up(voltsAt(night))} V，本例最多 ${HIGH} V。${fix}真机会保护关机；保护没起作用，后面的设备会烧坏，甚至起火。`,
    }),
    weak: () => ({
      title: '深夜电压拉不到 0',
      hint: `深夜用电少，断开时线圈里的电流也少，开关还有 ${cycleOf(night).left.toFixed(0)} V 就接通。每次都白白发热，剩得越多越热。${fix}`,
    }),
  }
  return card[trouble]()
}
