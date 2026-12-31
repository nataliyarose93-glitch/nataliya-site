import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { DecideFirst, HoldTheBus } from './BusRounds'
import { ShapeTheCurrent } from './ShapeRound'
import './pfc.css'

const ROUNDS: Round[] = [
  {
    id: 'shape',
    name: '捏波形',
    goals: ['中间两段，把电流拉到虚线', '整条贴住虚线：3 kW，不超过 16 A'],
    View: ShapeTheCurrent,
    won: {
      title: '电流长得和电压一样了',
      text: '同样的功率，这个形状要的电流最小，电线也最凉。3 kW 要由电工接专用回路，家里普通墙插一般只有 10 A。',
      terms: '像不像，工程师叫功率因数（PF）。把电流捏成这个形状，叫功率因数校正（PFC）。',
    },
  },
  {
    id: 'hold',
    name: '稳母线',
    goals: ['用电突然翻倍，稳住母线'],
    View: HoldTheBus,
    won: {
      title: '进出相等，母线就停住',
      text: '进来的比用掉的多，电容充电，母线上升；少了，电容放电，母线下降。',
      terms: '母线约 400 V，由大电容撑着。断电以后它还在，碰到会致命。',
    },
  },
  {
    id: 'decide',
    name: '自己定',
    goals: ['清唱，用电变小。先定好电流', '电网电压往下掉，用电不变'],
    View: DecideFirst,
    won: {
      title: '电网晃，母线不晃',
      text: '电流跟着电压的形状走，电网最省力。进出不相等，差额由母线电容顶着。',
      terms: '功率等于电压乘电流。所以选零件时，要按最低的输入电压来算最大电流。',
    },
  },
]

export default function PfcGame({ onComplete }: GameProps) {
  return <Game title="PFC 功率因数校正" rounds={ROUNDS} onComplete={onComplete} />
}
