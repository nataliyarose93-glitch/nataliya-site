import type { GameProps } from '../../levels/types'
import { Game, type Round } from '../kit/Game'
import { BatteryDrone, LightDrone } from './DroneRounds'
import { PickFrequency } from './FrequencyRound'
import './drone.css'

const ROUNDS: Round[] = [
  {
    id: 'frequency',
    name: '调快慢',
    goals: ['小灯在闪，调到不闪、也不烫', '收音机更挑剔，起伏要更小', '45 °C 的车里，还要伺候好相机'],
    View: PickFrequency,
    won: {
      title: '太慢会抖，太快会烫',
      text: '开关得越快，电压越平稳。可每开关一次都要发一点热，所以频率要选在中间。',
      terms: '每次开关发的热，工程师叫它“开关损耗”。',
    },
  },
  {
    id: 'light',
    name: '减重',
    goals: ['太重了。换小线圈，再压住起伏', '更小的无人机，线圈还要再轻'],
    View: LightDrone,
    won: {
      title: '开关快，线圈就能小',
      text: '线圈小了，起伏会变大；开关快一点，又能压回去。充电头越做越小，靠的就是这个。',
    },
  },
  {
    id: 'battery',
    name: '换电池',
    goals: ['换了 8 V 电池，三个滑块一起调', '再换 16 V 电池，送完最后一单'],
    View: BatteryDrone,
    won: {
      title: '你设计了一个开关电源',
      text: '占空比定电压，频率和电感一起管起伏，频率还管发热。基础篇的几个参数，你都用上了。',
    },
  },
]

export default function PwmGame({ onComplete }: GameProps) {
  return <Game title="功率开关管与 PWM" rounds={ROUNDS} onComplete={onComplete} />
}
