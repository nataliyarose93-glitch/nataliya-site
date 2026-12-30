import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { PumpByHand } from './HandRound'
import { RideTheStorm } from './StormRound'
import { WindTheCoil } from './WindRound'
import './flyback.css'

const ROUNDS: Round[] = [
  {
    id: 'hand',
    name: '存和放',
    goals: ['按住让河豚鼓起来，松手叫醒小控', '小控醒了，一直在用电，别断供', '小控开始干活，用电更多了'],
    View: PumpByHand,
    won: {
      title: '先存起来，再放过去',
      text: '按住的时候，能量存在河豚肚子里，对岸什么也没收到。松手以后，才放到对岸。按的时间长一倍，存的能量是四倍。',
      terms: '河豚就是变压器的磁芯。这样一存一放的电源，叫“反激”。',
    },
  },
  {
    id: 'wind',
    name: '绕圈数',
    goals: ['小控要 12 V，右边该绕几圈？', '换成 5 V 的芯片，再绕一次', '24 V 的风扇：先算，再通电'],
    View: WindTheCoil,
    won: {
      title: '圈数定了电压',
      text: '接通时间没变，右边每多绕一圈，输出就高出差不多 1.8 V。',
      terms: '左右圈数的比，工程师叫它“匝比”。',
    },
  },
  {
    id: 'storm',
    name: '两头顾',
    goals: ['开关快顶不住了，换个圈数', '电网不稳，守住 12 V'],
    View: RideTheStorm,
    won: {
      title: '一个匝比，管着两头',
      text: '放能的时候，输出电压会乘上匝比，顶回开关这边。右边圈数太少，开关扛的电压太高；太多，电流又太大。',
      terms: '顶回来的这一份，工程师叫它“反射电压”。',
    },
  },
]

export default function PufferGame({ onComplete }: GameProps) {
  return <Game title="反激：辅助电源" rounds={ROUNDS} onComplete={onComplete} />
}
