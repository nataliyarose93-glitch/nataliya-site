import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { Choose, Decide, Watch } from './rounds'
import '../full-bridge/full-bridge.css'
import '../flyback/flyback.css'
import './power-devices.css'

const ROUNDS: Round[] = [
  {
    id: 'watch',
    name: '看懂',
    goals: ['一只管子，热从哪里来？'],
    View: Watch,
    won: {
      title: '热从两处来',
      text: '通着的时候，电流流过电阻，热得慢，但时间长。换手那一下，电压和电流都在，时间极短，却热得很猛。这不是短路：只是同一只管子还没换完手。',
      terms: '工程师的叫法：前一份叫“导通损耗”，后一份叫“开关损耗”。这是 400 V 的母线，断电以后电容里还存着高压，真的碰到会致命。',
    },
  },
  {
    id: 'choose',
    name: '选管子',
    goals: ['选电阻，热不超过 8 W', '母线最高 440 V，选耐压'],
    View: Choose,
    won: {
      title: '耐压够用，再选电阻',
      text: '断开那一下，母线最高的电压再加上尖峰，还要留余量，不够就会击穿、炸裂伤人。耐压也不是越高越好：一样大的芯片，电阻会变大。',
      terms: '“只用到八成”和 8 W 都是本例的数，不能照搬。本例的二极管是碳化硅的，换成普通的快恢复二极管，接通那一下会热得多。',
    },
  },
  {
    id: 'decide',
    name: '自己定',
    goals: ['换手更频繁，重新选管子', '母线高了一倍，再选一次'],
    View: Decide,
    won: {
      title: '没有最好，只有合适',
      text: '换手频繁，就挑电荷少的材料。母线高，先挑耐压够的。最后选电阻：太大，通着时热；太小，换手时热。',
      terms: '管子的参数和发热上限都是本例的数，不能照搬。800 V 以上的母线，断电以后同样还存着电，要先放完，再由有资格的人量过确认。',
    },
  },
]

export default function DeviceGame({ onComplete }: GameProps) {
  return <Game title="功率管：热从哪来" rounds={ROUNDS} onComplete={onComplete} />
}
