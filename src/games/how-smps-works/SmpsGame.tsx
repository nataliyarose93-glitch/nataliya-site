import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { HoldSteady, LightTheLamp, WhichIsHotter } from './rounds'
import './smps.css'

const ROUNDS: Round[] = [
  {
    id: 'duty',
    name: '点灯',
    goals: ['开关一通一断，灯会怎样？', '换成 9 V 的灯，拖到它刚好亮', '又换了一只灯。想好通多久，再通电'],
    View: LightTheLamp,
    won: {
      title: '通得越久，灯越亮',
      text: '通一半的时间，灯就得到一半的电压。',
      terms: '工程师的叫法：接通时间的占比是“占空比”。蓝和绿只表示电流走哪条路，不是电线的颜色。小点画的是平均电流，电流的起伏没画，两个开关换手时都断开的一小会儿也没画。',
    },
  },
  {
    id: 'steady',
    name: '稳住',
    goals: ['电池忽高忽低，把灯稳在 5 V'],
    View: HoldSteady,
    won: {
      title: '电池乱晃，灯一直稳',
      text: '电池高，接通就短；电池低，接通就长。真的开关电源里，有一颗芯片每秒替你调很多次。',
    },
  },
  {
    id: 'heat',
    name: '谁更烫',
    goals: ['和老式电源比一比', '换了新电池。想好通多久，再通电'],
    View: WhichIsHotter,
    won: {
      title: '开关不硬扛电压，所以凉得多',
      text: '开关通得越久，平均电压越高。3 kW 电源里，400 V 要变成 48 V：靠硬扛，近九成的电会变成热，所以要用开关。',
      terms: '各级的调法不同：PFC 也靠接通的长短，LLC 主要靠改频率。这里只算了开关的发热，真的大电源里，开关和线圈照样会烫手。5 V、12 V 和温度只是本例的数。',
    },
  },
]

export default function SmpsGame({ onComplete }: GameProps) {
  return <Game title="开关电源怎么工作" rounds={ROUNDS} onComplete={onComplete} />
}
