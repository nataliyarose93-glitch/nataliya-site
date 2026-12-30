import type { GameProps } from '../../levels/types'
import { Game, type Round, type RoundProps } from '../kit/Game'
import { BoardRound } from './BoardRound'
import { APART, HIGHLAND, SLOTTED } from './boards'
import './safety-spacing.css'

const Apart = (props: RoundProps) => <BoardRound {...props} tasks={APART} />
const Slotted = (props: RoundProps) => <BoardRound {...props} tasks={SLOTTED} />
const Highland = (props: RoundProps) => <BoardRound {...props} tasks={HIGHLAND} />

const ROUNDS: Round[] = [
  {
    id: 'apart',
    name: '移远点',
    goals: ['移开 48 V 插座，别让火花和蚂蚁碰到蓝色', '探头拖着一根走线，线也算', '螺丝是垫脚石，两样都要摆好'],
    View: Apart,
    won: {
      title: '火花跳不到，蚂蚁爬不到',
      text: '红色接着市电，蓝色人会碰到。两边只要有一处太近，整块板都不安全。走线和螺丝也算在内。',
      terms: '走空气的最短距离，叫电气间隙。沿表面的最短距离，叫爬电距离。5 和 8 mm 只是游戏里的数，真的要按电压、污染程度、板材和海拔去查标准。',
    },
  },
  {
    id: 'slot',
    name: '开条槽',
    goals: ['光耦的脚挪不动，用槽拦住蚂蚁', '槽拦不住火花，芯片也要挪'],
    View: Slotted,
    won: {
      title: '槽让蚂蚁绕了远路',
      text: '沿表面走要绕过槽，路就变长了。火花照样从槽上面直接飞过去，所以电气间隙一点没变。',
      terms: '太窄的槽不算数，脏东西和潮气会把它填上。这里的 1 mm 也是游戏里的数：最窄多少，标准按污染程度规定，越脏要越宽。',
    },
  },
  {
    id: 'highland',
    name: '高原',
    goals: ['高原空气薄，本例里火花能跳 6.5 mm 了'],
    View: Highland,
    won: {
      title: '到了高原也守得住',
      text: '空气越薄，火花跳得越远，电气间隙就要加大。蚂蚁走的是表面，爬电距离没有变。国内的信息设备标准默认按海拔 5000 米算，只有标明仅在 2000 米以下使用的，才能按平原算。',
      terms: '这些毫米数只是游戏里的数，不能照搬。真的产品要按安全标准另外定，由有资质的人确认。',
    },
  },
]

export default function BarrierGame({ onComplete }: GameProps) {
  return <Game title="安规与隔离距离" rounds={ROUNDS} onComplete={onComplete} />
}
