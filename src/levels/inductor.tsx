import { lazy } from 'react'
import type { LevelContent } from './types'

export const INDUCTOR: LevelContent = {
  Game: lazy(() => import('../games/inductor/CoilGame')),
  found: (
    <div className="prose">
      <ol>
        <li>线圈里的电流不能突然停。断开时，要给它留一条路，不然电压冲到几百伏，把开关打坏。</li>
        <li>线圈越大，电流变得越慢，起伏就越小。太大了，又赶不上变化。</li>
        <li>每次接通的时间短了，线圈就能换小。</li>
      </ol>
    </div>
  ),
  example: (
    <div className="prose">
      <p className="prose-formula">电流的变化 = 线圈两端的电压 × 时间 ÷ 电感量</p>
      <p>线圈两端加 7 V，持续 2 µs，电感 22 µH：7 V × 2 µs ÷ 22 µH ≈ 0.64 A。</p>
      <p>如果平均电流是 2 A，最高点就是 2 + 0.64 ÷ 2 ≈ 2.3 A。选电感时，要看这个最高点。</p>
      <p className="fine-print">适用于这段时间里电压不变、电流没有断过，而且线圈没有饱和。</p>
      <p className="fine-print">画面上的蓝和绿，只表示开关通着还是断着，不是电线的颜色。绿带和限时，都只是本例的数。</p>
      <p className="fine-print">画面省掉了几样：线圈不会饱和，小灯冷的热的电阻都一样，开关切换不花时间也不发热。“几百伏”没有细算，真机上要看线圈和开关管。</p>
    </div>
  ),
  mistakes: (
    <div className="prose">
      <ul>
        <li>只看平均电流，忘了峰值更高。电流太大，磁芯会饱和，电感量突然变小，电流猛冲上去。</li>
        <li>忘了续流的路。继电器、电磁阀、电机里都有线圈，断开时一样会打坏开关。</li>
        <li>以为电源只有 12 V 就电不到人。带线圈的电路，断开的一瞬间能冲到几百伏。</li>
        <li>把二极管接反。一接通就是短路。</li>
      </ul>
    </div>
  ),
}
