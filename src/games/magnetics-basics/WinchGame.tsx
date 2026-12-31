import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { CutTheCore, LiftBlind, WindTheCoil } from './rounds'
import './winch.css'

const ROUNDS: Round[] = [
  {
    id: 'turns',
    name: '绕线',
    goals: ['电流有个尖峰，多绕几匝会怎样？', '绕几匝吊西瓜？电流别冲过上限，磁芯别装太满'],
    View: WindTheCoil,
    won: {
      title: '匝数不能少，也不能多',
      text: '少了，电流起伏大。多了，起伏小，可是同样的电流，磁芯更满。满了，电流猛冲。',
      terms: '磁芯装满，叫“磁饱和”。蓝和绿只表示电流走哪条路，不是电线的颜色。小点越大，电流越大，只是示意。没画的有：两个开关换手时都断开的一小会儿，还有线圈自己的发热。',
    },
  },
  {
    id: 'gap',
    name: '开缝',
    goals: ['钢琴重得多，磁芯早就满了。切一条缝呢？', '缝开多宽吊钢琴？还是那两条，都别超'],
    View: CutTheCore,
    won: {
      title: '开了缝，同一颗磁芯吊起了钢琴',
      text: '缝窄了，磁芯会满。缝宽了，线圈变弱，电流起伏大。',
      terms: '这条缝叫“气隙”，线圈存的能量，大部分就在缝里。0.6 A、6 A 和 85% 只是本例的数，不能照搬：真的要查磁芯和管子的手册，按最热的时候算。',
    },
  },
  {
    id: 'blind',
    name: '自己定',
    goals: ['换了一台吊机。想好缝开多宽，再起吊'],
    View: LiftBlind,
    won: {
      title: '磁芯一满，线圈就几乎拦不住电流',
      text: '电流和匝数越大，缝就要越宽。3 kW 电源里，PFC 的电感也要留这份余量，按最热、电流最大的那一刻算。变压器不一样：匝数越少，反而越容易满。',
      terms: '真的吊机还要有断电就自动抱紧的刹车，吊着东西时，下面绝不能站人。',
    },
  },
]

export default function WinchGame({ onComplete }: GameProps) {
  return <Game title="磁性元件基础" rounds={ROUNDS} onComplete={onComplete} />
}
