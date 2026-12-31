import { lazy } from 'react'
import type { LevelContent } from './types'

export const BUCK: LevelContent = {
  Game: lazy(() => import('../games/buck/BuckGame')),
  found: (
    <div className="prose">
      <ol>
        <li>开关通，线圈存能；开关断，线圈放能。线圈放在哪边，决定电压往下还是往上。</li>
        <li>Buck：中间点的方波和输入一样高。接通更久，方波更宽，平均更高，但最多到输入电压。</li>
        <li>Boost：接通更久，线圈存得更多。开关一断，线圈和电池一起推，中间点就跳到输入上面。最低也接近输入电压。</li>
        <li>线圈的电流有起伏，多出来的流进电容，不够的由电容补。Boost 的开关一通，线圈就不给输出送电，小船全靠电容。小船的电流几乎不变。</li>
      </ol>
    </div>
  ),
  example: (
    <div className="prose">
      <p>一个周期里，线圈的电流升多少，就要降多少，不然它会越积越大。所以：</p>
      <p className="prose-formula">接通时的电压 × 接通时间 = 断开时的电压 × 断开时间</p>
      <p>下面用 12 V 输入来算，占空比记作 D。</p>
      <p className="prose-formula">Buck：（输入 − 输出）× D = 输出 ×（1 − D），得到 输出 = 输入 × D</p>
      <p>D = 50%：12 × 0.5 = 6 V。</p>
      <p className="prose-formula">Boost：输入 × D =（输出 − 输入）×（1 − D），得到 输出 = 输入 ÷（1 − D）</p>
      <p>D = 50%：12 ÷ 0.5 = 24 V。D = 75%：12 ÷ 0.25 = 48 V。</p>
      <p className="fine-print">
        适用于线圈电流一直没有降到零的时候，也没有算二极管和线圈电阻的压降。游戏里算了这些压降，所以读数会低一点。
      </p>
      <p className="fine-print">
        图上的蓝和绿只表示开关通、断时电流走哪条路，不是电线的颜色。50 V、12 V 上下 1 V 这些界限只是本例的数，不能照搬。图上没画刚通电时冲进电容的大电流，也没画开关切换时的发热和尖峰。图上还省掉了保险丝，以及盯着输出、自动调节接通时间的控制电路，真的设备不能少了它们。
      </p>
    </div>
  ),
  mistakes: (
    <div className="prose">
      <ul>
        <li>让 Boost 空载工作，又没有反馈。每个周期都往电容里送能量，却没人用，输出会一直升高，直到有零件损坏。输入只有 12 V，输出也可能冲到上百伏，碰到会触电，电容也可能爆开。</li>
        <li>以为 Boost 不开关，就没有输出。电还是会从线圈和二极管流过去，输出差不多等于输入。</li>
        <li>只按输出电流选 Boost 的线圈。升到 3 倍，线圈里的电流也至少是输出的 3 倍。</li>
      </ul>
    </div>
  ),
}
