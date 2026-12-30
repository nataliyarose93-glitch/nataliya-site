import type { GameProps } from '../../levels/types'
import { Game, type Round, type RoundProps } from '../kit/Game'
import { Bench, type Why } from './Bench'
import { APART, BELOW, measure, SPEED, type Design, type Task } from './tasks'
import './dragons.css'

const WHY: Why = {
  spike: { title: '尖峰冲破了耐压', hint: '醒得太快，电流变得太猛，线路里那点电感把电压顶过了 650 V。真的管子会当场击穿，炸裂伤人。把阻力加大。' },
  slow: { title: '管子烧坏了', hint: '醒得太慢，半开的时间就长。半开时电压和电流都在，最烫。真的管子过热会短路炸裂。把阻力减小。' },
  idle: { title: '空档太长，管子烧坏了', hint: '两条都睡着时，电流只能挤过管子里的二极管，压降大、发热多。把空档收短一点。' },
  short: { title: '两条龙一起醒，短路了', hint: '这条还没睡着，那条就醒了，400 V 母线直接短路。真的管子会炸裂伤人。阻力越大，睡得也越慢，空档就要越长。' },
  woken: { title: '睡着的龙被拽醒了', hint: '对面一开，电压猛变，把睡着这条的栅极顶过了线，两边一起通。真的 400 V 母线这样短路，管子会炸裂伤人。把空档加长。' },
  pierced: { title: '压过头，栅极击穿了', hint: '栅极只受得住 −8 V，一瞬间的下冲也算。那层绝缘很薄，击穿了就坏，管子常常变成短路，跟着炸裂。少压一点。' },
}
const PRESS = { ...WHY, woken: { ...WHY.woken, hint: '管子一热，醒来线就低了。对面一开，电压猛变，睡着这条的栅极被顶过了线，两边一起通。真的 400 V 母线这样短路，管子会炸裂伤人。睡着时再往下压一点。' } }

const Speed = (p: RoundProps) => <Bench {...p} tasks={SPEED} why={WHY} note={(d, t) => `你选了 ${d.ohms} Ω：${figures(d, t)}`} />
const Apart = (p: RoundProps) => <Bench {...p} tasks={APART} why={WHY} note={(d, t) => `你选了 ${d.ohms} Ω 和 ${d.dead} ns，两条都睡着的时间有 ${(measure(d, t).result.apart * 1e9).toFixed(0)} ns。`} />
const Below = (p: RoundProps) => <Bench {...p} tasks={BELOW} why={PRESS} note={(d, t) => `你的驱动：${d.ohms} Ω，${d.dead} ns，−${d.below.toFixed(1)} V。${figures(d, t)}`} />

function figures(d: Design, task: Task) {
  const { result, watts } = measure(d, task)
  return `尖峰 ${result.peak.toFixed(0)} V，开关发热 ${watts.toFixed(0)} W。`
}

const ROUNDS: Round[] = [
  {
    id: 'speed',
    name: '醒得多快',
    goals: ['调快慢：尖峰别太高，管子别太烫', '来回快了一倍，更容易烫，再调一次'],
    View: Speed,
    won: {
      title: '太快冒尖，太慢发烫',
      text: '醒得快，发热少，可是线路里的电感会把电压顶出尖峰。尖峰至少离耐压两成。来回得越快，半开的次数越多，越容易烫。',
      terms: '龙就是开关管，叫它醒的是“栅极”，那点阻力叫“栅极电阻”。真机常把开和关的电阻分开调。',
    },
  },
  {
    id: 'apart',
    name: '轮流醒',
    goals: ['留多长空档，才不会一起醒？', '尖峰最多 440 V，阻力和空档一起调'],
    View: Apart,
    won: {
      title: '醒得慢，睡得也慢',
      text: '阻力一加大，尖峰是低了，可是这条龙睡下去也慢了，空档就要跟着加长。改了一个，另一个也要重新量。',
      terms: '空档就是“死区时间”。30 ns 余量只是本例的数，真机要按最慢的管子、最差的温度和负载来定。',
    },
  },
  {
    id: 'below',
    name: '别被拽醒',
    goals: ['管子热了，龙容易醒。压住它', '来回快一倍，三样一起调'],
    View: Below,
    won: {
      title: '压得住，又没压坏',
      text: '管子越热，醒来线越低。往零以下压，睡着的龙就拽不醒；压过头，栅极会击穿。两头都要留余量。停机以后，母线还带着电，等它放完、量过没电，才能碰。',
      terms: '压到零以下叫“关断负压”，被对面拽醒叫“误开通”。上龙的栅极跟着几百伏一起跳，普通探头的地夹绝不能夹上去，要用隔离探头或高压差分探头。',
    },
  },
]

export default function GateGame({ onComplete }: GameProps) {
  return <Game title="栅极驱动与隔离" rounds={ROUNDS} onComplete={onComplete} />
}
