import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { Assemble } from './Assemble'
import { Decide, Watch } from './rounds'
import './buck.css'

const ROUNDS: Round[] = [
  {
    id: 'assemble',
    name: '换位置',
    goals: ['给零件换个位置，潜到 6 V', '同样的零件，飞到 24 V', '最后一种装法，去海底下面，−12 V'],
    View: Assemble,
    won: {
      title: '三个零件，三种本领',
      text: '零件没换，开关的节奏也没变。线圈放在哪边，决定了电压往下、往上，还是翻到负数。',
      terms: '工程师把往下的叫 Buck（降压），往上的叫 Boost（升压）。翻到负数的，是第 7 关反激电源的前身。',
    },
  },
  {
    id: 'watch',
    name: '看懂',
    goals: ['Buck 接通更久会怎样？停在 9 V', 'Boost 接通更久呢？停在 28 V'],
    View: Watch,
    won: {
      title: '一个变宽，一个跳高',
      text: 'Buck 的方波变宽，平均就高。Boost 存得多，一断开就跳得高。',
      terms: '接通的时间占一个周期的多少，工程师叫“占空比”。Buck：输出 ≈ 输入 × 接通的占比。Boost：输出 ≈ 输入 ÷ 断开的占比。蓝和绿只表示电流走哪条路，不是电线的颜色。',
    },
  },
  {
    id: 'decide',
    name: '自己定',
    goals: ['换了电池，还要 12 V。想好再通电', '又换一块，还是要 12 V'],
    View: Decide,
    won: {
      title: '开关通，线圈存能；开关断，线圈放能',
      text: '线圈放在哪边，决定电压往下还是往上。',
      terms: '输入会在目标上下变的设备，常用一个升降压电路自动切换，不用改接线。3 kW 电源里，PFC 那一级就是 Boost，这条规律照样成立。LLC 不一样：线圈和电容来回振荡，靠改频率来稳住输出。',
    },
  },
]

export default function BuckGame({ onComplete }: GameProps) {
  return <Game title="Buck 与 Boost" rounds={ROUNDS} onComplete={onComplete} />
}
