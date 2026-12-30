import type { GameProps } from '../../levels/types'
import { Game, type Round, type RoundProps } from '../kit/Game'
import { Bench, type Why } from './Bench'
import { coins, CUT, FASTER, KINDS, MATERIAL, measure, type Design, type Task } from './tasks'
import './wafer.css'

const WHY: Why = {
  volts: { title: '耐压不够，当场击穿', hint: '母线偏高时有 880 V，650 V 的管子扛不住。真的管子会炸裂，碎片能伤人。耐压至少要留两成余量。' },
  hard: { title: '电没放完，管子就合上了', hint: '芯片越大，存的电越多。时间到了还剩着电压，合上时全在芯片里烧掉，电流也会猛冲。真的管子会过热，甚至炸裂。换一块小一点的。' },
  hot: { title: '管子烧坏了', hint: '芯片太小，阻力大，电流一直在上面发热。真的管子过热会变成短路，跟着炸裂。换一块大一点的。' },
}
const watts = (d: Design, t: Task) => {
  const h = measure(d, t)
  return `导通 ${h.conduction.toFixed(0)} W，开关 ${h.switching.toFixed(0)} W`
}

const Cut = (p: RoundProps) => <Bench {...p} tasks={CUT} why={WHY} note={(d, t) => `你切了 ${d.milliohms} mΩ：${watts(d, t)}。`} />
const Faster = (p: RoundProps) => <Bench {...p} tasks={FASTER} why={WHY} note={(d, t) => `你的方案：${d.milliohms} mΩ，每秒 ${d.kHz / 10} 万次。${watts(d, t)}。`} />
const Material = (p: RoundProps) => (
  <Bench {...p} tasks={MATERIAL} why={{ ...WHY, hot: { ...WHY.hot, hint: `${WHY.hot.hint}换大了又放不完电，就换一种材料。` } }}
    note={(d, t) => `800 V 这单，你用了 ${d.milliohms} mΩ 的 1200 V ${KINDS.find((k) => k.kind === d.kind)!.name}，一只 ${coins(d)} 枚，${watts(d, t)}。`} />
)

const ROUNDS: Round[] = [
  {
    id: 'cut',
    name: '切多大',
    goals: ['切一块芯片：别太烫，也别太贵', '来回快了，也有钱了。越大越好？'],
    View: Cut,
    won: {
      title: '最大的，不是最凉的',
      text: '芯片大，阻力小，电流流过时发热少。可是大芯片也存更多的电。合上之前放不完，剩下的就全烧在芯片里。',
      terms: '这点阻力叫“导通电阻”，存的电叫“输出电荷”。先放完再合上，就是上次见过的“软开关”，这时开通几乎不发热。',
    },
  },
  {
    id: 'faster',
    name: '来回更快',
    goals: ['每秒 30 万次，那块还行吗？', '变压器要小到 65%，两样一起调'],
    View: Faster,
    won: {
      title: '越快，芯片越要小',
      text: '来回快了，留给放电的时间就短，大芯片来不及。变压器是小了，可芯片也得换小，导通就更烫。快多少，要一起算。',
      terms: '留给放电的时间就是“死区时间”。变压器变小的比例只是本例的估算，真机还要看磁芯材料和散热。',
    },
  },
  {
    id: 'material',
    name: '换材料',
    goals: ['每秒 50 万次，还要凉', '这单每秒 10 万次，越便宜越好', '母线换成 800 V，再挑一次'],
    View: Material,
    won: {
      title: '没有最好的，只有合适的',
      text: '硅便宜，慢一点够用。碳化硅和氮化镓存的电少，跑得快也凉。碳化硅还能扛更高的电压。先看耐压，再算发热，最后看价钱。',
      terms: '每种管子的栅极能承受的电压都不同，换管子，驱动也要重新选。价钱和参数都是本例的数，不能照搬。停机后母线还带着电，等它放完、量过没电，才能碰。',
    },
  },
]

export default function ChipGame({ onComplete }: GameProps) {
  return <Game title="功率器件选型" rounds={ROUNDS} onComplete={onComplete} />
}
