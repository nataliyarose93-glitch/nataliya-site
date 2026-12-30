import { lazy } from 'react'
import type { LevelContent } from './types'

export const LLC: LevelContent = {
  Game: lazy(() => import('../games/llc/PeakGame')),
  found: (
    <div className="prose">
      <ol>
        <li>在山顶右边，频率降一点，输出就升一点。输入掉了，就靠它把输出拉回来。</li>
        <li>开关两端的电压先降到 0 再接通，开通几乎不发热。翻过山顶，这个好处就没了。</li>
        <li>谐振电容越大，整座山越往低频挪。选它，就是在选频率要跑多远。</li>
      </ol>
    </div>
  ),
  example: (
    <div className="prose">
      <p className="prose-formula">谐振频率 = 1 ÷ (2π × √(谐振电感 × 谐振电容))</p>
      <p>电感 25 µH，电容 100 nF：1 ÷ (2π × √(25 µH × 100 nF)) ≈ 101 kHz。电容换成 82 nF，就升到约 111 kHz。</p>
      <p className="fine-print">这里的谐振电感包括变压器的漏感。真实的工作频率还跟着输入、负载和励磁电感变，不一定正好在这一点。</p>
    </div>
  ),
  mistakes: (
    <div className="prose">
      <ul>
        <li>只在正常输入下调好就收工。停电时输入最低、负载最重，山顶也最近，这才是最危险的时候。</li>
        <li>控制芯片没有设最低频率。输出一低，它就一直降频，直接翻过山顶。</li>
        <li>只看电容量，不看耐压和电流。谐振电容上有很大的高频电流，要按规格书选专用的型号。</li>
      </ul>
    </div>
  ),
}
