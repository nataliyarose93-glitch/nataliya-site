import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import '../pfc/pfc.css'
import './choke.css'
import { BlindRound, TurnsRound, WireRound } from './rounds'

const ROUNDS: Round[] = [
  {
    id: 'wire',
    name: '线径',
    goals: ['线圈太烫。换粗线，会怎样？', '电网掉到 176 V，电流更大。选线，通电'],
    View: WireRound,
    won: {
      title: '最热的时候也撑住了',
      text: '线越粗，电阻越小，铜损越低，可窗口就这么大。输出功率不变，电网电压越低，输入电流越大，所以要按最低的电压来选线。',
      terms: '电流在线里产生的热，叫“铜损”。磁通来回摆动，磁芯也会发热，叫“铁损”。蓝和绿只表示开关通和断，不是电线的颜色。小点越大，电流越大，只是示意。20 A、100 °C 和 85% 都只是本例的上限，不能照搬。',
    },
  },
  {
    id: 'turns',
    name: '匝数',
    goals: ['少绕几匝，电流会怎样？', '匝数和线径都归你，上限都别超'],
    View: TurnsRound,
    won: {
      title: '匝数刚刚好',
      text: '匝数太少，电感量小，电流起伏大，铁损也高。匝数太多，窗口只装得下细线，铜损高，磁芯也更容易饱和。',
      terms: '这只电感里铜损是大头，因为电流起伏只占一小部分。换一种电路，大头可能是铁损。',
    },
  },
  {
    id: 'blind',
    name: '自己定',
    goals: ['条件变了。想好三样，再通电'],
    View: BlindRound,
    won: {
      title: '匝数、线径、气隙，互相拉扯',
      text: '装得下、不过热、不饱和，三样都要，还要按电压最低、最热的时候算。本例的 3 kW PFC，就是两只这样的线圈并联。',
      terms: '气隙太窄，磁芯会饱和；太宽，电感量变小，电流起伏变大。真机上，气隙旁边的线还会额外发热，要离远一点，这一项游戏没有算。',
    },
  },
]

export default function ChokeGame({ onComplete }: GameProps) {
  return <Game title="电感设计" rounds={ROUNDS} onComplete={onComplete} />
}
