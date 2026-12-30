import type { GameProps } from '../../levels/types'
import { Game, type Round, type RoundProps } from '../kit/Game'
import { ChooseCoil, Decide } from './ChooseRound'
import { PathRound } from './PathRound'
import { ByHand } from './SwitchRound'
import './inductor.css'

const Drive = (p: RoundProps) => (p.step === 0 ? <ByHand {...p} /> : <ChooseCoil {...p} />)

const ROUNDS: Round[] = [
  {
    id: 'path',
    name: '留条路',
    goals: ['接通，再断开，看看会怎样', '放一个单向阀，给电流留条路'],
    View: PathRound,
    won: {
      title: '断开时，要给电流留条路',
      text: '线圈里的电流不能突然停。有路，它就绕着圈慢慢降；没有路，它就冲到几百伏，把开关打坏。',
      terms: '这条路叫“续流”，这个单向阀就是二极管。',
    },
  },
  {
    id: 'drive',
    name: '当开关',
    goals: ['你来当开关，让电流走在绿带里', '换机器来按。选只线圈，又稳又赶得上'],
    View: Drive,
    won: {
      title: '大线圈稳，小线圈快',
      text: '线圈越大，电流变得越慢，起伏就小；太大了，又赶不上。',
      terms: '线圈有多“不爱变”，叫“电感量”。电流的起伏，叫“纹波”。',
    },
  },
  {
    id: 'decide',
    name: '自己定',
    goals: ['每次接通变久了。想好线圈，再通电', '这回开关变快了。再定一次'],
    View: Decide,
    won: {
      title: '接通多久，线圈就跟着多大',
      text: '时间加倍，线圈也加倍，起伏就一样。反过来，开关越快，线圈就能越小，不过管子也更热，下一关就看这个。',
    },
  },
]

export default function CoilGame({ onComplete }: GameProps) {
  return <Game title="电感与续流" rounds={ROUNDS} onComplete={onComplete} />
}
