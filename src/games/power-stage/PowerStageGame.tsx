import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import '../llc/llc.css'
import './power-stage.css'
import { Both, Magnet, Turn } from './rounds'

const ROUNDS: Round[] = [
  {
    id: 'turns',
    name: '匝比',
    goals: ['母线 400 V，灯要 48\u00a0V 左右。先把圈数绕对', '换了一台，接上芯片。选一个匝比，三个时候都稳得住'],
    View: Turn,
    won: {
      title: '匝比管平时',
      text: '平时的母线电压 ÷ 要的输出电压，就是大概的匝比。这样，平时那一点就落在谐振频率附近，往快往慢都有余地。真机停电以后，母线上往往还有两三百伏，别碰。',
      terms: '左边叫“原边”，右边叫“副边”，圈数的比叫“匝比”。圈数只能是整数，7.5 : 1 真机会绕成 15 : 2。这种接法，左边两头加的是整个母线电压；换一种桥，算法就不一样。',
    },
  },
  {
    id: 'magnet',
    name: '励磁电感',
    goals: ['停电时母线掉得很低，把山抬高，又别太费电', '换了一台，停电掉得少，但更怕热。重新选一次'],
    View: Magnet,
    won: {
      title: '励磁电感管停电',
      text: '它越小，山越高，停电时越够得着；可空跑的电流也越大，平时一直费电。太大也不行：停电时山不够高，深夜电流又太少，拉不到 0。',
      terms: '只在左边来回跑的，叫“励磁电流”，也叫“环流”。真机把变压器的磁芯磨开一条气隙，来调励磁电感。',
    },
  },
  {
    id: 'both',
    name: '一起定',
    goals: ['换了一台机器，匝比和励磁电感都想好，再启动', '又换一台，平时和停电都变了，再定一次'],
    View: Both,
    won: {
      title: '先定匝比，再定励磁电感',
      text: '匝比让平时省力，励磁电感让停电时够得着。停电掉得越多，励磁电感就得越小，平时也就越费电。余力要留够，但不是越多越好。',
      terms: '12% 的余量、9 A 和 5 A 都只是本例的数：刚好留 12%，过载两成就只剩 1%～7%。真机还要算上零件误差、过载和温度。停下以后，母线电容里还存着高压，照样能电死人。',
    },
  },
]

export default function PowerStageGame({ onComplete }: GameProps) {
  return <Game title="功率级参数计算" rounds={ROUNDS} onComplete={onComplete} />
}
