import { lazy } from 'react'
import type { LevelContent } from './types'

export const FLYBACK: LevelContent = {
  Game: lazy(() => import('../games/flyback/PufferGame')),
  found: (
    <div className="prose">
      <ol>
        <li>反激电源先存能，再放能，两件事不同时做。</li>
        <li>匝比管输出电压，也管开关要扛多高的电压。</li>
        <li>开关扛的不只是母线的 400 V，还要加上输出顶回来的那一份，再加上尖峰。</li>
      </ol>
    </div>
  ),
  example: (
    <div className="prose">
      <p>辅助电源从 400 V 母线取电，输出 12 V。左边 60 圈，右边 7 圈，开关每个周期接通 21.7% 的时间。</p>
      <p className="prose-formula">匝比 = 原边圈数 ÷ 副边圈数</p>
      <p>60 ÷ 7 ≈ 8.6。原边接母线，副边接输出。</p>
      <p className="prose-formula">输出电压 ≈ 母线电压 × 占空比 ÷（1 − 占空比）÷ 匝比 − 二极管压降</p>
      <p>400 × 0.217 ÷ 0.783 ÷ 8.6 − 0.7 ≈ 12.2 V。</p>
      <p className="prose-formula">开关承受的电压 ≈ 母线电压 + 匝比 ×（输出电压 + 二极管压降）+ 尖峰</p>
      <p>400 + 8.6 × 12.9 ≈ 511 V，再加上尖峰。尖峰来自漏感，要靠吸收电路压住，游戏里大约 50 V。</p>
      <p className="prose-formula">一次存的能量 = ½ × 电感量 × 电流²</p>
      <p>½ × 6 mH ×（0.5 A）² = 0.75 mJ。</p>
      <p>辅助电源要多大功率，把用电的加起来就知道：控制芯片、栅极驱动、风扇、继电器，再留一些余量。</p>
      <p className="fine-print">输出电压的公式，只在磁芯每次都没放空时成立。每次都放空时，输出由存进去的能量和负载决定。数值都是举例，不是设计值。</p>
    </div>
  ),
  mistakes: (
    <div className="prose">
      <ul>
        <li>把反激变压器当成普通变压器。它其实是带两组线圈的电感，磁芯要开气隙才存得下能量。</li>
        <li>按 400 V 选开关管。母线最高时，还要加上反射电压和尖峰，再留余量。</li>
        <li>两组线圈的同名端接反。能量就不再是先存后放，一接通就会有很大的电流。</li>
        <li>漏算启动时的用电。风扇和继电器一起启动，辅助电压掉下去，控制电路就会重启。</li>
      </ul>
    </div>
  ),
}
