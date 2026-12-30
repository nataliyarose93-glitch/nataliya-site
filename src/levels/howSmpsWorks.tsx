import { lazy } from 'react'
import type { LevelContent } from './types'

export const HOW_SMPS_WORKS: LevelContent = {
  Game: lazy(() => import('../games/how-smps-works/SmpsGame')),
  found: (
    <div className="prose">
      <ol>
        <li>开关只会“通”和“断”，线圈和电容把它抹平。接通的时间占得越多，输出越高。这个比例叫“占空比”。</li>
        <li>输入电压变了，改一改占空比，输出就能稳住。</li>
        <li>老式的线性电源硬扛多余的电压，把它变成热。开关不硬扛，所以凉得多。</li>
      </ol>
    </div>
  ),
  example: (
    <div className="prose">
      <p className="prose-formula">占空比 = 输出电压 ÷ 输入电压</p>
      <p>输入 12 V，要 5 V：5 ÷ 12 ≈ 42%。输入降到 8 V，就要 5 ÷ 8 ≈ 63%。</p>
      <p className="fine-print">适用于理想的降压电路，而且电感里的电流一直没有断。真实电路有压降，占空比要再大一点。</p>
    </div>
  ),
  mistakes: (
    <div className="prose">
      <ul>
        <li>以为开关电源没有损耗。它只是损耗小，开关、线圈和电容都会发热。</li>
        <li>以为占空比越大越好。它只由输入和输出电压决定，调多了，输出就超了。</li>
      </ul>
    </div>
  ),
}
