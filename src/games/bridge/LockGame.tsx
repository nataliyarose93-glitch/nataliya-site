import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { RideTheEdge } from './EdgeRound'
import { OpenByHand } from './HandRound'
import { PowerTheMast } from './PowerRound'
import './bridge.css'

const ROUNDS: Round[] = [
  {
    id: 'hand',
    name: '当闸长',
    goals: ['这边关严了，再开另一边', '闸有快有慢，盯住它再按'],
    View: OpenByHand,
    won: {
      title: '一来一回，灯就亮着',
      text: '四扇闸两两轮流开，水一次向右、一次向左，推着轮子来回转。同一路的上闸和下闸，从来没有同时打开。',
      terms: '闸就是开关管，轮子就是变压器。同一路上下两只管子一起通，叫“直通”。',
    },
  },
  {
    id: 'edge',
    name: '留空档',
    goals: ['空档别太长，也要给最慢的闸留余量', '来回快了一倍，空档要更短'],
    View: RideTheEdge,
    won: {
      title: '够长，但不多留',
      text: '空档要比最慢的那扇闸更久，还要留余量，不然就短路。可留得太长，推的时间就少，灯也暗了。',
      terms: '这段两边都关着的时间，工程师叫它“死区时间”。',
    },
  },
  {
    id: 'power',
    name: '点亮基站',
    goals: ['给基站送 48 V', '来回快到四倍，再送一次 48 V'],
    View: PowerTheMast,
    won: {
      title: '3 kW 的主通道，你打通了',
      text: '匝比定输出的高低，死区再吃掉一点。频率越高，死区占的比例越大，匝比就要让一让。真机的匝比要按最低的母线电压来选，平时再缩短导通时间，把输出调回来。',
    },
  },
]

export default function LockGame({ onComplete }: GameProps) {
  return <Game title="桥式隔离变换" rounds={ROUNDS} onComplete={onComplete} />
}
