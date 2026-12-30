import { lazy } from 'react'
import type { LevelContent } from './types'

export const MOSFET_PWM: LevelContent = {
  Game: lazy(() => import('../games/mosfet-pwm/PwmGame')),
  found: (
    <div className="prose">
      <ol>
        <li>开关得越快，起伏越小，开关管也越热。</li>
        <li>频率高了，线圈就可以做小、做轻。</li>
        <li>输入电压变了，先改占空比，再看发热和起伏还行不行。</li>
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
    </div>
  ),
  mistakes: (
    <div className="prose">
      <ul>
        <li>以为频率越高越好。开关损耗会跟着涨，管子过热，寿命就短。</li>
        <li>只看导通电阻选管子。电阻越小的管子，往往切换得越慢，频率高时反而更热。</li>
        <li>线圈换小了，却没算电流的最高点。起伏变大，最高点也变高，磁芯可能饱和。</li>
      </ul>
    </div>
  ),
}
