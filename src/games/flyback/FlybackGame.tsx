import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { Choose, Decide, Watch } from './rounds'
import '../full-bridge/full-bridge.css'
import './flyback.css'

const ROUNDS: Round[] = [
  {
    id: 'watch',
    name: '看懂',
    goals: ['左右两边不相连，电怎么过去？', '你来当开关，送到 12 V 左右'],
    View: Watch,
    won: {
      title: '先存，再放',
      text: '开关通，左边往磁芯里存。开关断，存的从右边放出去。没放完就又接通，会从半路开始爬。',
      terms: '工程师的叫法：这种电路叫“反激”。磁芯要开气隙，才存得下能量。左边一直接着 400 V，真的电路碰到会致命。',
    },
  },
  {
    id: 'choose',
    name: '选圈数',
    goals: ['改右边的圈数，给控制板送 12 V 左右', '圈数定了，改接通时间，送 15 V 左右'],
    View: Choose,
    won: {
      title: '两头都要看',
      text: '圈数和接通时间定输出电压。接通越久，断开时顶回来的电压越高，开关要扛的就越多，还要加上尖峰。真的管子扛不住会炸裂伤人。',
      terms: `左右圈数的比叫“匝比”，顶回来的那份叫“反射电压”。640 V 和 0.55 A 只是本例的数，不能照搬。真机由控制电路随时调接通时间。`,
    },
  },
  {
    id: 'decide',
    name: '自己定',
    goals: ['母线和负载换了，想好再启动', '刚开机，母线还没升到 400 V，再定一次'],
    View: Decide,
    won: {
      title: '一个匝比，管着两头',
      text: '输出电压定了以后，右边圈数少，接通就得久，开关扛的电压高。圈数多，电流就大，磁芯容易存满。真机要按母线最低到最高、负载最大，都验算一遍。',
      terms: '真机断电以后，母线电容里还存着高压，照样能电死人。输出只有 12 V，也不等于能碰。',
    },
  },
]

export default function FlybackGame({ onComplete }: GameProps) {
  return <Game title="反激：辅助电源" rounds={ROUNDS} onComplete={onComplete} />
}
