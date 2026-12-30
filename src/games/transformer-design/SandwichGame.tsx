import type { GameProps } from '../../levels/types'
import { Game, type Round, type RoundProps } from '../kit/Game'
import { Bench, type Why } from './Bench'
import { ARRANGE, INSULATE, measure, plain, TURNS, type Design } from './tasks'
import './sandwich.css'

const WHY: Why = {
  thin: {
    title: '绝缘不够，直接出局',
    hint: '原边接着 400 V，副边是人会碰到的 48 V。绝缘一旦击穿，400 V 就窜到输出上，能电死人。本例至少要 0.4 mm，还得留余量。先垫够，再谈别的。',
  },
  full: { title: '塞不进去，磁芯合不上', hint: '原边和副边每挨着一处，就要多垫一层绝缘。让它们少挨几处。绝缘可以不加那么厚，但本例至少要垫 0.5 mm。' },
  saturated: { title: '磁芯饱和，电流冲上去了', hint: '圈数太少，每一圈分到的电压太高，磁芯装不下。多绕一圈。真的电路里，开关管会当场炸裂。' },
  core: { title: '磁芯太烫了', hint: '圈数少，磁芯里的磁场来回晃得厉害。多绕一圈。' },
  copper: { title: '铜太烫了', hint: '看哪一层最亮：它正挨着磁场的山顶。把原边和副边错开，让山矮下来。' },
  beside: { title: '铜箔挨着缝，会局部烧坏', hint: '中柱的缝会漏出磁场，在旁边整片的铜箔里转起涡流，那一块烫得多，能把绝缘烤坏。绝缘坏了，400 V 就可能窜到输出上。让原边靠着中柱：它是细线拧的，涡流小得多。' },
  gapSmall: { title: '原边电感太大', hint: '缝太窄，原边来回跑的电流太小，开关打开前电压降不到零，又热又吵。把缝加宽。' },
  gapLarge: { title: '原边电感太小', hint: '缝太宽，不干活的电流在原边来回跑，白白发热。把缝收窄一点。' },
  leakLow: { title: '漏感不够', hint: '山太矮，补不上电路缺的那点电感，谐振点就偏了。少错开一点，让山高一些。' },
  leakHigh: { title: '漏感太大', hint: '山太高、太宽，电感补过头，谐振点也会偏。再错开一点。' },
}
const COPPER_BY_TURNS = { title: '铜太烫了', hint: '圈数一多，铜变长变薄，挤在绕组里的磁场也更强，铜箔里会转起涡流。少绕一圈。' }
const THICKER = { title: '漏感不够', hint: '还差一点。少错开一处，或者把绝缘加厚：中间的空隙宽了，挤得下更多磁场。' }

const watts = (d: Design) => measure(d).heat.toFixed(1)

function PickTurns(p: RoundProps) {
  return <Bench {...p} tasks={TURNS} why={{ ...WHY, copper: COPPER_BY_TURNS }} note={(d) => `你的方案：缝 ${d.gap.toFixed(1)} mm，电感 ${measure(d).magnetizing.toFixed(0)} µH。`} />
}

function compare(d: Design) {
  const before = measure({ ...d, order: plain(d.order.length / 2) }).heat
  return `你排的 ${watts(d)} W，比不错开时少了 ${(before - measure(d).heat).toFixed(1)} W。剩下的热，真机要靠风扇或散热片带走。`
}
const Arrange = (p: RoundProps) => <Bench {...p} tasks={ARRANGE} why={WHY} note={compare} />

function finished(d: Design) {
  const m = measure(d)
  return `你的变压器：层间绝缘 ${d.paper.toFixed(1)} mm（本例要 0.4），漏感 ${m.leak.toFixed(1)} µH，发热 ${watts(d)} W（没算缝边），厚 ${m.depth.toFixed(1)} mm。`
}
const Insulate = (p: RoundProps) => <Bench {...p} tasks={INSULATE} why={{ ...WHY, leakLow: THICKER }} note={finished} />

const ROUNDS: Round[] = [
  {
    id: 'turns',
    name: '绕几圈',
    goals: ['选圈数，让这只变压器凉下来', '再调中柱的缝，让原边电感合适'],
    View: PickTurns,
    won: {
      title: '圈数管发热，缝管电感',
      text: '圈数少，磁芯烫；圈数多，铜烫。最凉的在中间。缝只改电感：这只变压器饱不饱和，看的是电压、时间和圈数，加宽缝救不了。',
      terms: '中柱的缝叫“气隙”，它定下的原边电感叫“励磁电感”。缝旁边的铜会额外发热，副边铜箔要离缝远一点。显示的瓦数没算这份热。',
    },
  },
  {
    id: 'arrange',
    name: '怎么排',
    goals: ['圈数不变，只换排法，再凉一点', '多绕一圈，还要留出 5 到 6 µH 漏感'],
    View: Arrange,
    won: {
      title: '错开排，山就矮了',
      text: '最烫的，是挨着磁场山顶的那层铜箔。原边副边错开，山矮了，铜凉了，漏感也跟着变小。电路要用漏感，就不能全错开。挨得越多，原副边之间的电容也越大，干扰更容易窜过去。',
      terms: '错开的排法像三明治，工程师就叫它“三明治绕法”。挤在绕组里、没有同时穿过两边的磁场，会像一只小电感，这就是“漏感”。',
    },
  },
  {
    id: 'insulate',
    name: '垫绝缘',
    goals: ['这样排最凉，可是绝缘够吗？', '漏感 7 到 8 µH，绝缘照样要够'],
    View: Insulate,
    won: {
      title: '绝缘先定，别的再谈',
      text: '绝缘占的地方，不能拿去换凉快。错开得越多，要垫的地方越多，窗口就越挤。垫够厚还只是一项：绕组两头、引出线和磁芯，每条路都要隔得够远。',
      terms: '0.4 和 0.5 mm 只是本例的数，不能照搬。沿表面的“爬电距离”和隔着空气的“电气间隙”，都要按安全标准另外定。做好后逐只做耐压测试，但通过了也不能证明距离够。',
    },
  },
]

export default function SandwichGame({ onComplete }: GameProps) {
  return <Game title="变压器设计" rounds={ROUNDS} onComplete={onComplete} />
}
