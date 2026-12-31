import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { HoldUp, LowMains, NextCustomer } from './rounds'
import '../pfc/pfc.css'
import './spec.css'

const ROUNDS: Round[] = [
  {
    id: 'low-mains',
    name: '电压低',
    goals: ['电网掉到 176 V，插座也别超过 16 A'],
    View: LowMains,
    won: {
      title: '该有劲时有劲，该让步时让步',
      text: '电网电压低了，要同样的功率，电流就得加大。所以低到一定程度，电源就主动少给功率，让电流停在插座受得了的地方。',
      terms: '这叫降额。少的是能给的功率：客户的机器要跟着少用，不然 48 V 也会往下掉。从多少伏开始，要写进规格书。',
    },
  },
  {
    id: 'hold-up',
    name: '断一下',
    goals: ['电网断 10 ms，母线别掉到 350 V'],
    View: HoldUp,
    won: {
      title: '断电那一下，靠电容撑着',
      text: '电网一断，音响用的电全从母线电容里掏。用电越多、断得越久，电容就要越大。',
      terms: '断电后还能撑多久，叫保持时间。要写清楚多大负载。电容里的电还在，断电以后碰到母线照样致命。',
    },
  },
  {
    id: 'next',
    name: '自己定',
    goals: ['换一位客户，先定满功率最低电压', '断电也变久了，再定母线电容'],
    View: NextCustomer,
    won: {
      title: '一份做得出来的规格',
      text: '用电变了、断电变久了，旧的数就不能照搬。',
      terms: '好的规格，每个数都带着条件：在多少伏、多大负载时算数。',
    },
  },
]

export default function SpecGame({ onComplete }: GameProps) {
  return <Game title="规格与系统架构" rounds={ROUNDS} onComplete={onComplete} />
}
