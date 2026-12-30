import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { Assemble } from './AssembleRound'
import { PhotoHunt } from './PhotoRound'
import { HoldTheLamp } from './TideRound'
import './buck.css'

const ROUNDS: Round[] = [
  {
    id: 'assemble',
    name: '换位置',
    goals: ['给零件换个位置，潜到 6 V 找章鱼', '同样的零件，飞到 24 V 找海鸥', '最后一种装法，去海底下面挖宝'],
    View: Assemble,
    won: {
      title: '三个零件，三种本领',
      text: '零件没换，开关的节奏也没变。线圈放在哪边，决定了电压往下、往上，还是翻到负数。',
      terms: '工程师把往下的叫 Buck（降压），往上的叫 Boost（升压）。翻到负数的，是第 7 关反激电源的前身。',
    },
  },
  {
    id: 'photo',
    name: '拍照',
    goals: ['选接法，再调高低，拍下三位邻居', '它们会游会飞，还会等不及'],
    View: PhotoHunt,
    won: {
      title: '六张照片，全拍到了',
      text: '下潜接法最高只到海面，起飞接法最低也在海面。越往上飞，推一点点就冲很高。',
    },
  },
  {
    id: 'tide',
    name: '守灯',
    goals: ['潮水在退，让灯一直有 12 V', '先涨潮，再退潮，灯不能灭太久'],
    View: HoldTheLamp,
    won: {
      title: '潮起潮落，灯一直亮着',
      text: '输入电压高于目标，就降压；低于目标，就升压。电池越用越低，很多设备用一个升降压电路自动切换，不用改接线。',
    },
  },
]

export default function SeaGame({ onComplete }: GameProps) {
  return <Game title="Buck 与 Boost" rounds={ROUNDS} onComplete={onComplete} />
}
