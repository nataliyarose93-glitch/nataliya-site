import type { GameProps } from '../../levels/types'
import { Game, type Round, type RoundProps } from '../kit/Game'
import { BoardRound } from './BoardRound'
import { HIGHLAND, SLOTTED } from './boards'
import { FindBorder } from './FindBorder'
import { HIGHLAND_AIR, NEED } from './physics'
import '../pfc/pfc.css'
import './safety-spacing.css'

const CHANGED = [
  { changes: [{ what: '海拔', from: '2000', to: '4000 m' }, { what: '本例空气里要', from: `${NEED.air}`, to: `${HIGHLAND_AIR} mm` }], tip: '芯片还在老地方，槽也开窄了。数格子，先摆好再放它们跑。' },
  { changes: [], tip: '还在 4000 m，多了一颗谁也不接的螺丝。芯片、槽和螺丝都能拖，先摆好再放它们跑。' },
]
const Slotted = (props: RoundProps) => <BoardRound {...props} tasks={SLOTTED} asks />
const Highland = (props: RoundProps) => <BoardRound {...props} tasks={HIGHLAND} hidden={CHANGED} />

const ROUNDS: Round[] = [
  {
    id: 'border',
    name: '找边界',
    goals: ['画一条边界，右边不能有连着市电的线'],
    View: FindBorder,
    won: {
      title: '边界在变压器中间',
      text: '变压器的两个线圈没有连在一起，电靠磁场过去。左边整个都连着市电，右边才是人能碰的 48 V。',
      terms: '这叫隔离。光耦、螺丝和板子也会跨在这条边界上，它们都得守住它。下一轮就看板子。',
    },
  },
  {
    id: 'slot',
    name: '拉开距离',
    goals: ['拖动槽，让蚂蚁多绕一点路', '槽拦不住火花，芯片也要挪'],
    View: Slotted,
    won: {
      title: '火花跳不到，蚂蚁爬不到',
      text: '沿表面走要绕过槽，路就变长了。火花照样从槽上面直接飞过去，所以电气间隙一点没变。',
      terms: '走空气的最短距离，叫电气间隙。沿表面的最短距离，叫爬电距离。这些毫米数只对本例的条件成立，不能拿去做设计。',
    },
  },
  {
    id: 'highland',
    name: '高原',
    goals: ['搬到 4000 米的高原，先摆好再看', '多了一颗螺丝，先摆好再看'],
    View: Highland,
    won: {
      title: '先画边界，再留够两条路',
      text: '空气越薄，火花跳得越远，电气间隙就要加大。蚂蚁走的是表面，爬电距离没有变。螺丝占的那一段，两条路都不算。',
      terms: '国内的信息设备标准更严：默认按海拔 5000 米算，4000 米也一样，要比这一局留得更多。只有标明仅在 2000 米以下使用的，才能按平原算。这些毫米数不能照搬。真的产品要按安全标准另外定，由有资质的人确认。',
    },
  },
]

export default function BarrierGame({ onComplete }: GameProps) {
  return <Game title="安规与隔离距离" rounds={ROUNDS} onComplete={onComplete} />
}
