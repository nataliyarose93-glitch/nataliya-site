import { lazy } from 'react'
import type { LevelContent } from './types'

export const BRIDGE: LevelContent = {
  Game: lazy(() => import('../games/bridge/BridgeGame')),
  found: (
    <div className="prose">
      <ol>
        <li>四只管子两两轮流导通，变压器就被一来一回地推着。</li>
        <li>同一路的上下两只管子，不能同时导通，中间要留死区。</li>
        <li>死区要长过最慢的那只管子，还要留余量；太长，输出就低了。</li>
        <li>频率越高，死区占的比例越大，开关损耗也越大。</li>
      </ol>
    </div>
  ),
  example: (
    <div className="prose">
      <p>母线 400 V，匝比 8 : 1，每秒来回 10 万次（100 kHz），死区 150 ns（已含余量）。</p>
      <p className="prose-formula">死区占的比例 = 2 × 死区时间 × 频率</p>
      <p>2 × 150 ns × 100 kHz = 3%。每个周期推两次，每次都要等一段死区。</p>
      <p className="prose-formula">输出电压 ≈ 母线电压 ÷ 匝比 ×（1 − 死区占的比例）− 压降</p>
      <p>400 ÷ 8 × 0.97 − 1 ≈ 47.5 V。压降来自整流管和绕组，这里按 1 V 算。</p>
      <p>频率升到 400 kHz，死区还是 150 ns，比例就变成 12%，输出只剩 43 V。匝比换成 7 : 1，才回到约 49 V。</p>
      <p className="fine-print">适用于输出带滤波电感、电感电流不断、管子硬开关的全桥。下一关的 LLC 不用这个公式，但同样要留死区。数值都是举例，不是设计值。</p>
    </div>
  ),
  mistakes: (
    <div className="prose">
      <ul>
        <li>按管子的典型关断时间定死区。每只管子、每路驱动都有差别，温度和负载变了也会变，轻载时常常更慢。要按最慢的情况算，再加余量。</li>
        <li>只在程序里设死区。程序会出错，驱动芯片最好还有硬件互锁，不让上下管一起导通。</li>
        <li>以为死区够长就不会直通。对面的管子开得太快，会把这边已经关断的栅极顶起来，又误开通。</li>
        <li>以为保险丝能救管子。直通时电流几百纳秒就冲到几百安，保险丝来不及，要靠驱动的快速保护。</li>
        <li>两个方向推的时间不一样长。变压器会慢慢偏向一边，磁芯饱和，电流猛冲。</li>
      </ul>
    </div>
  ),
}
