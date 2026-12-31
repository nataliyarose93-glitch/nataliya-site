import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { OrderRound, PaperRound, TurnsRound } from './rounds'
import './sandwich.css'

const ROUNDS: Round[] = [
  {
    id: 'turns',
    name: '绕几圈',
    goals: ['给这只变压器选圈数，让它凉下来', '再调中柱的缝，帮开关省力'],
    View: TurnsRound,
    won: {
      title: '圈数管磁，缝管电流',
      text: '圈数少，磁芯烫；圈数多，铜烫。最凉的在中间。缝只改留在左边的电流：这只变压器饱不饱和，看的是电压、时间和圈数，加宽缝救不了。',
      terms: '中柱的缝叫“气隙”，留在左边的电流叫“励磁电流”。第 9 关里，就是它把开关电压拉到 0。缝旁边的铜会额外发热，副边铜箔要离缝远一点。显示的瓦数没算这份热：有的排法要再多二十瓦左右，过了关也可能太烫。26 W 和 6.5 到 9 A 都只是本例的数。',
    },
  },
  {
    id: 'arrange',
    name: '怎么排',
    goals: ['圈数不变，只换排法，再凉一点', '副边改成 4 圈，还要留出 3 到 5 µH 漏感'],
    View: OrderRound,
    won: {
      title: '错开排，山就矮了',
      text: '最烫的，是挨着磁场山顶的那层铜箔。原边副边错开，山矮了，铜凉了，漏感也跟着变小。电路要用漏感，就不能全错开。挨得越多，原副边之间的电容也越大，干扰更容易窜过去。',
      terms: '错开的排法像三明治，工程师就叫它“三明治绕法”。挤在绕组里、没有同时穿过两边的磁场，会像一只小电感，这就是“漏感”。真机的漏感要做出样品来量。',
    },
  },
  {
    id: 'insulate',
    name: '垫绝缘',
    goals: ['这样排最凉，可是绝缘够吗？', '换了一台机器。想好排法和绝缘，再送检'],
    View: PaperRound,
    won: {
      title: '绝缘先定，别的再谈',
      text: '绝缘占的地方，不能拿去换凉快。错开得越多，要垫的地方越多，窗口就越挤。垫够厚还只是一项：绕组两头、引出线和磁芯，每条路都要隔得够远。照这里的数绕出来的变压器，不能当安全隔离用：48 V 那边照样可能电死人。',
      terms: '0.4 和 0.5 mm 只是本例的数，不能照搬。沿表面的“爬电距离”和隔着空气的“电气间隙”，都要按安全标准另外定。做好后要由受过培训的人逐只做耐压测试，测试用的高压会致命；通过了也不能证明距离够。',
    },
  },
]

export default function SandwichGame({ onComplete }: GameProps) {
  return <Game title="变压器设计" rounds={ROUNDS} onComplete={onComplete} />
}
