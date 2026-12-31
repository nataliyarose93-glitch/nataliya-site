import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { Choose, Decide, Watch } from './rounds'
import './capacitor.css'

const ROUNDS: Round[] = [
  {
    id: 'watch',
    name: '看懂',
    goals: ['电源老是断一下，电容能顶多久？'],
    View: Watch,
    won: {
      title: '没电的那一段，靠电容顶着',
      text: '有电时它存电，断电时它送电。电容越大，电压掉得越慢。',
      terms: '拔掉电源，电容里还留着电。这里才 6 V，不要紧；高压电容里剩下的电，能要人命。',
    },
  },
  {
    id: 'choose',
    name: '选电容',
    goals: ['断电也别重启，还得装进盒子', '小电脑更忙，用电翻倍。再选一次'],
    View: Choose,
    won: {
      title: '用电多一倍，掉得也快一倍',
      text: '送出去的电流大了，同样的电容就顶不了那么久，要换大的。',
      terms: '3 V、3.3 V 和盒子的大小，都只是本例的数。',
    },
  },
  {
    id: 'decide',
    name: '自己定',
    goals: ['这回断电更久。想好电容，再通电', '换了小盒子，断电也短了。再定一次'],
    View: Decide,
    won: {
      title: '断电多久，用电多少，电容就要多大',
      text: '没电的那一段靠电容顶着：电容越大、用电越少，电压掉得越慢。够用，再留点余量，就不必更大。',
    },
  },
]

export default function CapacitorGame({ onComplete }: GameProps) {
  return <Game title="电容" rounds={ROUNDS} onComplete={onComplete} />
}
