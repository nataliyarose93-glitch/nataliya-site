import { lazy } from 'react'
import type { LevelContent } from './types'

export const CAPACITOR: LevelContent = {
  Game: lazy(() => import('../games/capacitor/CapacitorGame')),
  found: (
    <div className="prose">
      <ol>
        <li>没电的那一段靠电容顶着：电容越大、用电越少，电压掉得越慢。</li>
        <li>断电时，小电脑用多少电流，电容就送多少。换大电容，送的电流不变，只是能顶更久。</li>
        <li>断电变长、用电变多，电容都要跟着变大。</li>
      </ol>
    </div>
  ),
  example: (
    <div className="prose">
      <p className="prose-formula">掉下去的电压 = 电流 × 断电时间 ÷ 电容量</p>
      <p>小电脑用 50 mA，断电 60 ms，电容 2200 µF：0.05 A × 0.06 s ÷ 0.0022 F ≈ 1.4 V。原来有 5.6 V，还剩约 4.2 V，够用。</p>
      <p className="fine-print">适用于这段时间里电流不变，而且电容自身的电阻可以忽略。</p>
      <p className="fine-print">画面上的蓝和绿，只表示电源有电还是断电，不是电线的颜色。3 V、3.3 V、断电时间和盒子的大小，都只是本例的数。</p>
      <p className="fine-print">画面省掉了几样：电容自身的电阻和漏电；真的小电脑，电压越低，往往要的电流越大；电容的个头也跟种类和耐压有关。</p>
    </div>
  ),
  mistakes: (
    <div className="prose">
      <ul>
        <li>按标称容量算陶瓷电容。加上直流电压以后，很多陶瓷电容的实际容量会少一大截，要查规格书里的曲线。</li>
        <li>以为电容越大越好。它更占地方，刚上电时要灌满它，那一下的电流也更大，可能烧断保险丝。</li>
        <li>忘了断电以后电容里还有电。高压电容里剩下的电，足以致命。</li>
      </ul>
    </div>
  ),
}
