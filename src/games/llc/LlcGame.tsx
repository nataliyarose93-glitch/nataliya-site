import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import './llc.css'
import { Steady, Swap, Watch } from './rounds'
import { HIGH, LOW } from './tasks'

const ROUNDS: Round[] = [
  {
    id: 'watch',
    name: '看懂',
    goals: ['停电了，母线从 400 V 掉到 250 V，灯不够亮。降频率试试'],
    View: Watch,
    won: {
      title: '剩下的电流，帮开关省力',
      text: '关断时线圈里还有电流，它把开关电压拉到 0，再接通就不费力。翻过山顶，电流提前倒流，几百伏还在就接通，真机上管子可能当场炸裂。',
      terms: '先降到 0 再接通，叫“零电压开通”，是软开关的一种。开关管自带的二极管，叫“体二极管”。',
    },
  },
  {
    id: 'steady',
    name: '稳住',
    goals: ['停电了，把基站的输出拉回来', '来电了，深夜用电很少，重新稳住'],
    View: Steady,
    won: {
      title: '改频率，就能稳住输出',
      text: '在山顶右边，频率降一点，输出就升一点。母线低了往低调，母线高了往高调，但永远离山顶远一点。',
      terms: `真机由控制芯片来调，比手快得多。母线电容通常只够撑几十毫秒，更久要靠备用电源。${LOW}～${HIGH} V 只是本例的数。`,
    },
  },
  {
    id: 'swap',
    name: '换电容',
    goals: ['芯片自己调频率。选一颗电容，停电和深夜都稳得住', '换了一台机器，想好电容再启动', '又换一台，停电时母线更低，再定一次'],
    View: Swap,
    won: {
      title: '电容定了山在哪里',
      text: '电容越大，整座山越往左，频率越低。要让停电时够得着绿带，又离山顶够远，深夜也压得住。',
      terms: '12% 的余量只是本例的数。线圈和电容定出“谐振频率”，它一变，整座山跟着挪。它在山顶右边的山坡上，不是山顶。真机停下以后，母线电容里还存着高压，照样能电死人。',
    },
  },
]

export default function LlcGame({ onComplete }: GameProps) {
  return <Game title="软开关与 LLC" rounds={ROUNDS} onComplete={onComplete} />
}
