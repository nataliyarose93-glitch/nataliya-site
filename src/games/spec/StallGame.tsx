import type { GameProps } from '../../levels/types'
import { Game, type Round, type RoundProps } from '../kit/Game'
import { CONTRACT, EFFICIENCY, VOLTAGE } from './physics'
import { SpecRound } from './SpecRound'
import './spec.css'

const Efficiency = (props: RoundProps) => <SpecRound {...props} tasks={EFFICIENCY} />
const Voltage = (props: RoundProps) => <SpecRound {...props} tasks={VOLTAGE} />
const Contract = (props: RoundProps) => <SpecRound {...props} tasks={CONTRACT} both />

const ROUNDS: Round[] = [
  {
    id: 'efficiency',
    name: '定效率',
    goals: ['老板要最好的，可钱不够，冰淇淋也不能化', '换了小机柜，散热更差，老板添了点钱'],
    View: Efficiency,
    won: {
      title: '不化，也付得起',
      text: '进来的功率，没变成输出的都变成热。效率越高，热越少，可是越往上越贵。指标要定在够用的地方，不是最高的地方。',
      terms: '效率 = 输出功率 ÷ 输入功率。写指标时，要一起写清楚输入电压和负载。',
    },
  },
  {
    id: 'voltage',
    name: '定电压',
    goals: ['昨晚的电压：高峰要有劲，插头别过热', '换一台 95% 的电源，再定一次'],
    View: Voltage,
    won: {
      title: '该有劲时有劲，该让步时让步',
      text: '电网电压低了，要同样的功率，电流就得加大。所以低到一定程度，电源就主动少输出，让电流停在插座受得了的地方。',
      terms: '电压低了就少输出，叫降额。从多少伏开始降，要写进规格书。一个晚上的记录不够：国内 220 V 供电，正常时也可能低到 198 V。',
    },
  },
  {
    id: 'contract',
    name: '写合同',
    goals: ['两项一起定，四个数都要合格', '电网更差，机柜更小，再签一份'],
    View: Contract,
    won: {
      title: '一份做得出来的规格',
      text: '效率高一点，同样的功率要的电流就小一点，满功率最低电压也能再低一点。指标互相牵着，要一起定。',
      terms: '好的规格，每个数都带着条件：在多少伏、多大负载时算数。',
    },
  },
]

export default function StallGame({ onComplete }: GameProps) {
  return <Game title="规格与系统架构" rounds={ROUNDS} onComplete={onComplete} />
}
