import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import './phase-shift.css'
import { Choose, Land, Watch } from './rounds'

const ROUNDS: Round[] = [
  {
    id: 'watch',
    name: '看懂',
    goals: ['灯不够亮。让右边晚一点换手'],
    View: Watch,
    won: {
      title: '错开多少，就推多久',
      text: '四只管子各通一半时间，频率也不变。左右两边同时推，才有输出。右边换得越晚，推得越久，输出越高。',
      terms: '右边比左边晚多少，叫“移相角”。没人推的时候，电流在上面或下面转圈，叫“续流”。',
    },
  },
  {
    id: 'land',
    name: '等到 0',
    goals: ['深夜用电少。定好空档，等电压到 0 再接通', '换了一台机器，重新定空档'],
    View: Land,
    won: {
      title: '左边更难降到 0',
      text: '右边断开时，输出线圈的电流还在帮忙，拉得快。左边断开时，电流已经小了一点，只剩串联线圈在拉，用电一少就不够。空档太短，拉不到；太长，又弹回去。',
      terms: '左边叫“滞后桥臂”，右边叫“超前桥臂”。空档叫“死区”，这里从管子关严以后算起。真机要另加最慢的关断时间，再留余量，20 ns 只是本例的数。',
    },
  },
  {
    id: 'choose',
    name: '选线圈',
    goals: ['芯片自己调移相角和空档。选一颗线圈，深夜和停电都要行', '换了一台机器，想好线圈再启动', '又换一台，再定一次'],
    View: Choose,
    won: {
      title: '一颗线圈，要顾两头',
      text: '线圈越大，深夜左边越容易降到 0；可电流掉头也越慢，停电时输出越容易掉。两头都要留余量。',
      terms: '电流掉头时没有输出，叫“占空比丢失”。用电再少下去，左边还是降不到 0，管子会多发热，真机要另想办法。真机停下以后，母线电容里还存着高压，照样能电死人。',
    },
  },
]

export default function PhaseShiftGame({ onComplete }: GameProps) {
  return <Game title="移相全桥" rounds={ROUNDS} onComplete={onComplete} />
}
