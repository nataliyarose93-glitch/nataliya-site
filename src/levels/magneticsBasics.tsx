import { lazy } from 'react'
import type { LevelContent } from './types'

export const MAGNETICS_BASICS: LevelContent = {
  Game: lazy(() => import('../games/magnetics-basics/WinchGame')),
  found: (
    <div className="prose">
      <ol>
        <li>磁芯能装的磁通有限。装满了就是磁饱和：电感量骤降，电流猛冲，管子可能烧毁。所以要留余量，不能装到刚好满。</li>
        <li>电流由负载决定时，匝数越多，磁芯越容易满。不开气隙，光改匝数，存不了更多能量。</li>
        <li>开了气隙，磁芯能承受更大的电流，电感量会变小，要多绕几匝补回来。</li>
      </ol>
    </div>
  ),
  example: (
    <div className="prose">
      <p>磁芯装了多少，用磁密来量，单位是特斯拉（T）。拿游戏里的磁芯来算，截面积 20 mm²，绕 12 匝，气隙 0.3 mm：</p>
      <p className="prose-formula">磁密的摆幅 = 电压 × 时间 ÷ (匝数 × 截面积)</p>
      <p>5 V × 5.8 µs ÷ (12 × 20 mm²) ≈ 0.12 T。这是每个周期里来回摆动的部分，和气隙无关。</p>
      <p className="prose-formula">最高磁密 = 电感量 × 最高电流 ÷ (匝数 × 截面积)</p>
      <p>13 µH × 5.1 A ÷ (12 × 20 mm²) ≈ 0.28 T，离饱和还有一点距离。</p>
      <p className="fine-print">
        第二个公式只在饱和之前成立。功率铁氧体在 100 °C 时，大约 0.3 到 0.4 T 就开始饱和，要查所用材料的规格书，再留余量。这里的数值只用来演示。
      </p>
    </div>
  ),
  mistakes: (
    <div className="prose">
      <ul>
        <li>死记“匝数越多越容易饱和”。这要看什么是固定的：电感的电流由负载决定，匝数多才更容易满；变压器的电压和时间是固定的，反而是匝数越少越容易满。</li>
        <li>只用电桥量电感量。电桥的电流很小，看不出饱和，要在最大电流下再测。</li>
        <li>只按常温核对。铁氧体越热，越早饱和。</li>
        <li>以为磁芯都一样。铁氧体损耗小，但满得早、满得突然；磁粉芯里有很多细小的缝，满得慢，损耗通常更大。</li>
      </ul>
    </div>
  ),
}
