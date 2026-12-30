import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { Choose, Decide, Watch } from './rounds'
import './bridge.css'

const ROUNDS: Round[] = [
  {
    id: 'watch',
    name: '看懂',
    goals: ['四只管子，怎么把电送过去？'],
    View: Watch,
    won: {
      title: '轮流推，中间留空档',
      text: '一对管子正着推，另一对反着推，电才能一直送过变压器。空档里没人推，空档越长，电压越低。',
      terms: '工程师的叫法：四只管子这样接是“全桥”，空档是“死区时间”。',
    },
  },
  {
    id: 'choose',
    name: '选空档',
    goals: ['空档要够长，电压也要进绿色区间', '改左边的圈数，给基站送 48 V 左右'],
    View: Choose,
    won: {
      title: '空档保安全，圈数定电压',
      text: '空档要比最慢的管子更长，还要留余量。不然同一路上下两只同时通，叫“直通”，真的 400 V 母线会让管子炸裂伤人。',
      terms: '50 ns 和 46～52 V 只是本例的数，不能照搬。真机的空档通常一次定好，按最慢的情况再加余量，不会贴着边调。左右圈数的比叫“匝比”。',
    },
  },
  {
    id: 'decide',
    name: '自己定',
    goals: ['频率高了，想好再通电', '换了母线和管子，再定一次'],
    View: Decide,
    won: {
      title: '频率越高，空档越占地方',
      text: '每个周期要空两次。频率翻倍，空档占的比例也翻倍，匝比就要让一让。真机的匝比要按最低的母线电压来选，平时再缩短导通时间，把输出调回来。',
      terms: '下一关的 LLC 不用这个算法，但同样要留死区。真机断电以后，母线电容里还存着高压，照样能电死人。',
    },
  },
]

export default function BridgeGame({ onComplete }: GameProps) {
  return <Game title="桥式隔离变换" rounds={ROUNDS} onComplete={onComplete} />
}
