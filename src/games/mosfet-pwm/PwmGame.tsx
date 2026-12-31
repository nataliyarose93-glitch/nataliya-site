import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { Climb, Decide, Hot } from './rounds'
import './pwm.css'

const ROUNDS: Round[] = [
  {
    id: 'watch',
    name: '看懂',
    goals: ['开关变快，会发生什么？', '电流为什么会爬高？', '先算，再通电'],
    View: Climb,
  },
  {
    id: 'choose',
    name: '选快慢',
    goals: ['电流收进绿色区间，管子别超过 65 °C', '过了！管子为什么会热？', '先算，再通电'],
    View: Hot,
  },
  {
    id: 'decide',
    name: '自己定',
    goals: ['换了线圈，换了机箱。算好再通电'],
    View: Decide,
    won: {
      title: '频率，你会算了',
      text: '起伏定最慢，发热定最快，频率选在中间。线圈小，开关就要快。',
      laws: [
        {
          formula: 'ΔI = V × t ÷ L',
          use: '算电流爬多高，或者线圈要多大。',
          holds: '电压不变，线圈没饱和。',
          returns: '第 5 关 Buck、第 7 关反激、第 17 关绕电感。',
        },
        {
          formula: 'P = E × f',
          use: '算切换有多热，最快能开多快。E ≈ ½ × V × I × 切换时间。',
          holds: '切换时，电压和电流同时都在。',
          returns: '第 14 关选管子。第 9 关 LLC 开通时几乎没有电压，才敢更快。',
        },
      ],
      terms: '0.5 A、65 °C 和每 10 mW 升 2 °C，只是本例的数，不能照搬。真的要查管子的手册，再实测。',
    },
  },
]

export default function PwmGame({ onComplete }: GameProps) {
  return <Game title="功率开关管与 PWM" rounds={ROUNDS} onComplete={onComplete} />
}
