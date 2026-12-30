import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { Choose, Decide, Watch } from './rounds'
import './pwm.css'

const ROUNDS: Round[] = [
  {
    id: 'watch',
    name: '看懂',
    goals: ['开关变快，会发生什么？'],
    View: Watch,
    won: {
      title: '快了，电流稳，管子热',
      text: '接通的时间短，电流爬不高；切换的次数多，热就多。',
      terms: '工程师的叫法：每秒通断多少次是“开关频率”，电流的起伏是“纹波”，切换时发的热是“开关损耗”。蓝和绿只表示电流走哪条路，不是电线的颜色。',
    },
  },
  {
    id: 'choose',
    name: '选快慢',
    goals: ['电流收进绿色区间，管子别超过 65 °C', '换了小线圈，电流爬得更急。再选一次'],
    View: Choose,
    won: {
      title: '线圈小，开关就要快',
      text: '反过来也一样：开关快，线圈就能做小。充电头越做越小，也靠这一条，还要换上切换时发热更少的管子。',
      terms: '0.5 A 和 65 °C 只是本例的数，不能照搬。起伏常从满载电流的 20%～40% 起步，再看发热和体积；温度要看管子的手册和真实的散热。',
    },
  },
  {
    id: 'decide',
    name: '自己定',
    goals: ['大线圈，热机箱。想好再通电', '小线圈，凉机箱。再定一次'],
    View: Decide,
    won: {
      title: '开关越快，电流越稳，管子越热',
      text: '前提是线圈不换。3 kW 电源里，PFC 那一级也这样取舍，常用几十到一百多千赫。LLC 不一样：它靠改频率来稳住输出。它开通时几乎不发热，才敢开得更快，关断时还是会热。',
    },
  },
]

export default function PwmGame({ onComplete }: GameProps) {
  return <Game title="功率开关管与 PWM" rounds={ROUNDS} onComplete={onComplete} />
}
