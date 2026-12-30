import { lazy } from 'react'
import type { LevelContent } from './types'

export const INDUCTOR: LevelContent = {
  Game: lazy(() => import('../games/inductor/BalloonGame')),
  found: (
    <div className="prose">
      <ol>
        <li>线圈里的电流不会突变，只会慢慢升、慢慢降。</li>
        <li>电感量越大，电流越稳；太大了，又跟不上变化。</li>
        <li>开关断开时，一定要给电流留一条路，不然它会把开关打坏。</li>
      </ol>
    </div>
  ),
  example: (
    <div className="prose">
      <p className="prose-formula">电流的变化 = 线圈两端的电压 × 时间 ÷ 电感量</p>
      <p>线圈两端加 7 V，持续 2 µs，电感 22 µH：7 V × 2 µs ÷ 22 µH ≈ 0.64 A。</p>
      <p>如果平均电流是 2 A，最高点就是 2 + 0.64 ÷ 2 ≈ 2.3 A。选电感时，要看这个最高点。</p>
      <p className="fine-print">适用于这段时间里电压不变、电流没有断过，而且线圈没有饱和。</p>
    </div>
  ),
  mistakes: (
    <div className="prose">
      <ul>
        <li>只看平均电流，忘了峰值更高。电流太大，磁芯会饱和，电感量突然变小，电流猛冲上去。</li>
        <li>忘了续流的路。继电器、电磁阀、电机里都有线圈，断开时一样会打坏开关。</li>
        <li>把二极管接反。一接通就是短路。</li>
      </ul>
    </div>
  ),
}
