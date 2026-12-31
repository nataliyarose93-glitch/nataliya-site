import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { Hold, Tune, Watch } from './rounds'
import '../full-bridge/full-bridge.css'
import '../flyback/flyback.css'
import './gate-drive.css'

const ROUNDS: Round[] = [
  {
    id: 'watch',
    name: '看懂',
    goals: ['一只管子，怎么接通？'],
    View: Watch,
    won: {
      title: '平台：忙着搬电荷',
      text: '栅极升到一半会停住：驱动送来的电荷，都拿去让中点掉下来了。栅极电阻小，搬得快，换手就快，尖峰也更高。太高会把管子击穿、炸裂伤人。',
      terms: '工程师的叫法：停住的这一段叫“米勒平台”。这是 400 V 的母线，断电以后电容里还存着高压，真的碰到会致命。',
    },
  },
  {
    id: 'tune',
    name: '调快慢',
    goals: ['选栅极电阻，两头都别超', '一只关死，再开另一只'],
    View: Tune,
    won: {
      title: '快慢要挑，空档要留',
      text: '换手太快，尖峰高；太慢，发热多。一只关断了，另一只才能通，不然母线短路，管子炸裂。换了栅极电阻，空档要重新算。',
      terms: '工程师的叫法：从关上管到开下管，叫“死区时间”。这些数按凉的管子、400 V 的母线算，只适合本例。管子热了门槛会降低，同样的设定会被顶开，下一轮就来解决。',
    },
  },
  {
    id: 'hold',
    name: '按得住',
    goals: ['管子热了，要按得住', '换手更频繁，重新选'],
    View: Hold,
    won: {
      title: '关着的，也要按住',
      text: '一只管子接通，中点猛掉，会把关着的那只顶起来。顶过门槛，就是短路炸裂。关着时压到负压，就多了余量；压得太深，栅极会坏。',
      terms: '上下的余量都是本例的数。−8 V 只是一瞬间的极限，长期能压多深要看手册，常常只有 −4 V 左右。停机以后，母线还带着高压。',
    },
  },
]

export default function GateGame({ onComplete }: GameProps) {
  return <Game title="栅极驱动：开得快，关得住" rounds={ROUNDS} onComplete={onComplete} />
}
