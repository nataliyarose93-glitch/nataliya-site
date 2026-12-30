import { lazy } from 'react'
import type { LevelContent } from './types'

export const POWER_DEVICES: LevelContent = {
  Game: lazy(() => import('../games/power-devices/ChipGame')),
  found: (
    <div className="prose">
      <ol>
        <li>先看耐压：母线最高时，也只用到额定值的八成。</li>
        <li>芯片越大，导通电阻越小，导通发热越少，但也更贵，存的电更多。</li>
        <li>软开关的 LLC 里，开通几乎不发热。芯片太大，死区里放不完电，软开关就没了，发热一下子冲上去。</li>
        <li>硅、碳化硅、氮化镓各有合适的地方：频率高，用后两种；母线高，用高压的碳化硅；频率不高又要省钱，用硅。</li>
      </ol>
    </div>
  ),
  example: (
    <div className="prose">
      <p>母线 400 V、3 kW 的全桥 LLC，原边电流有效值 9.8 A。硅管冷的时候 45 mΩ，热了变成约 2.1 倍，95 mΩ。</p>
      <p className="prose-formula">导通发热 = 2 × 电流有效值² × 热态导通电阻</p>
      <p>电流随时都要流过两只管子：2 × 9.8² × 95 mΩ ≈ 18 W，四只一起算。</p>
      <p className="prose-formula">放完电要多久 ≈ 2 × 一只管子的输出电荷 ÷ 励磁电流</p>
      <p>45 mΩ 这只约存 580 nC，励磁电流 8 A：2 × 580 nC ÷ 8 A ≈ 145 ns。栅极关断还要约 30 ns，不过最后几十伏拖得慢，不必等到底，150 ns 的死区刚好够用。</p>
      <p>死区到了电压还没放完，剩下的能量每次都烧掉，还要乘上频率。</p>
      <p className="prose-formula">驱动发热 = 栅极电荷 × 驱动电压 × 频率</p>
      <p>70 nC × 12 V × 100 kHz ≈ 0.08 W 一只，这里很小；频率到几百 kHz，再认真算。</p>
      <p className="fine-print">适用于软开关的全桥。硬开关的电路，开通和关断的发热都要另外算，双脉冲测试就是量它们的。数值都是举例，不是设计值，要以手册里高温下的数为准。</p>
    </div>
  ),
  mistakes: (
    <div className="prose">
      <ul>
        <li>只看手册首页的额定电流。那是外壳保持在 25 °C 时的数，真机做不到，要按发热和散热来算。</li>
        <li>用 25 °C 的导通电阻算发热。管子热了，电阻会涨，硅管能涨到两倍多。</li>
        <li>只挑导通电阻最小的。芯片太大，软开关就保不住，轻载和启动时更难。</li>
        <li>以为换成氮化镓就一定更好。它的栅极只受得住很小的过压，有的型号也扛不住雪崩，驱动和布线都要重做。</li>
        <li>以为一直是软开关。启动、短路和负载突变时会变成硬开关，管子要扛得住这几下。</li>
        <li>以为停机就安全了。母线电容还带着几百伏，要等它放完，再量一遍确认没电。</li>
      </ul>
    </div>
  ),
}
