import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { ShapeTheCurrent } from './ShapeRound'
import { EveningPeak, PlayTheShow } from './ShowRounds'
import './pfc.css'

const ROUNDS: Round[] = [
  {
    id: 'shape',
    name: '捏波形',
    goals: ['点亮舞台：3 kW，专用插座限 16 A', '还是 3 kW，把电流捏得和虚线一样'],
    View: ShapeTheCurrent,
    won: {
      title: '同样的功率，更小的电流',
      text: '电流挤成尖峰，电线就更热。和电压长得一样时，电流最小。电压低的两头，反而要接通更久。3 kW 要由电工接专用回路，家里普通墙插一般只有 10 A。',
      terms: '像不像，工程师叫功率因数（PF）。把电流捏成这个形状，叫功率因数校正（PFC）。',
    },
  },
  {
    id: 'show',
    name: '开演',
    goals: ['试音：橙线对齐方块，歌手就站稳', '正式演出：看好下一首，提前调'],
    View: PlayTheShow,
    won: {
      title: '全场大合唱，灯没闪一下',
      text: '进来的比用掉的多，母线就往上升；少了就往下掉。两边一样多，它才停住。',
      terms: '歌手脚下的电压叫母线电压，约 400 V，由大电容撑着。断电以后它还在，碰到会致命。',
    },
  },
  {
    id: 'evening',
    name: '晚高峰',
    goals: ['电网电压往下掉，撑到返场结束'],
    View: EveningPeak,
    won: {
      title: '电网晃，舞台不晃',
      text: '功率等于电压乘电流。电网电压掉了，要同样的功率，电流就得加大。',
      terms: '所以选零件时，要按最低的输入电压来算最大电流。',
    },
  },
]

export default function ConcertGame({ onComplete }: GameProps) {
  return <Game title="PFC 功率因数校正" rounds={ROUNDS} onComplete={onComplete} />
}
