import { lazy } from 'react'
import type { LevelContent } from './types'

export const MOSFET_PWM: LevelContent = {
  Game: lazy(() => import('../games/mosfet-pwm/PwmGame')),
  found: (
    <div className="prose">
      <ol>
        <li>每次接通的时间短，电流爬不高，起伏就小。剩下的起伏由电容吸收，小灯的电流几乎不变。</li>
        <li>每次切换都热一下。开关得越快，次数越多，开关管越热。</li>
        <li>线圈小，电流爬得急，开关就要更快。反过来，开关快了，线圈就能做小。</li>
      </ol>
    </div>
  ),
  example: (
    <div className="prose">
      <p>开关管的热有两部分。拿 12 V 输入、1 A 电流、每秒开关 50 万次来算：</p>
      <p className="prose-formula">导通损耗 = 电流² × 导通电阻</p>
      <p>1² × 0.03 Ω = 0.03 W。</p>
      <p className="prose-formula">开关损耗 ≈ ½ × 输入电压 × 电流 × 切换时间 × 频率</p>
      <p>½ × 12 V × 1 A × 14 ns × 500 kHz ≈ 0.04 W。频率翻倍，这一项也翻倍，导通损耗不变。</p>
      <p className="fine-print">切换时间是开和关加起来的。这是粗略估算，没有算管子的寄生电容，实际会再高一些。</p>
      <p className="fine-print">波形 3 把每次切换都画成一样热。真的管子，开通通常比关断更热，两样都跟当时的电流有关。画面上的温度还包括机箱的温度和导通损耗，波形 3 没有画它们。</p>
    </div>
  ),
  mistakes: (
    <div className="prose">
      <ul>
        <li>以为频率越高越好。开关损耗会跟着涨，管子过热，寿命就短。</li>
        <li>只看导通电阻选管子。电阻越小的管子，往往切换得越慢，频率高时反而更热。</li>
        <li>以为上管一断，下管马上就能通。两只管子只要同时通一下，电源就直接短路，管子会烧坏。真电路换手时，要先让两只都断开一小会儿，叫“死区”。画面上省掉了这一小会儿。</li>
        <li>线圈换小了，却没算电流的最高点。起伏变大，最高点也变高，磁芯可能饱和。</li>
      </ul>
    </div>
  ),
}
