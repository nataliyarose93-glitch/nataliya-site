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
      <h4>占空比的公式怎么来的</h4>
      <ol>
        <li>接通时，电池比灯高出一截，线圈两端的电压 = 输入 − 输出，电流往上涨。断开时，线圈两端的电压 = 输出，电流往下落。</li>
        <li>涨落多少，要看“电压 × 时间”。灯稳住以后，涨多少就落多少，不然电流会越积越大。所以游戏里上下两块黄色一样大：</li>
      </ol>
      <p className="prose-formula">(输入 − 输出) × 接通的占比 = 输出 × 断开的占比</p>
      <ol start={3}>
        <li>断开的占比 = 1 − 接通的占比。代进去，两边的“输出 × 接通的占比”消掉，剩下：输入 × 接通的占比 = 输出。接通的占比就是占空比：</li>
      </ol>
      <p className="prose-formula">占空比 = 输出电压 ÷ 输入电压</p>
      <p>伏 ÷ 伏，单位消掉了，所以它只是一个比例。</p>
      <p>成立的条件：这是降压电路，输出比输入低；灯已经稳住；线圈里的电流一直没有断；开关和线圈上丢掉的电压小到可以忽略。</p>
      <h4>代数字算一遍</h4>
      <p>电池 12&nbsp;V，灯要 5&nbsp;V。</p>
      <ol>
        <li>占空比：5 ÷ 12 ≈ 42%。</li>
        <li>验算黄色：接通时多 7&nbsp;V，7 × 42% ≈ 2.9；断开时少 5&nbsp;V，5 × 58% = 2.9。一样大。</li>
        <li>反过来算输出：12&nbsp;V × 42% ≈ 5.0&nbsp;V。</li>
      </ol>
      <p>本例允许 4.5 到 5.5&nbsp;V，正好在中间，所以够用。真的开关会丢一点电压，仿真里少了约 0.03&nbsp;V，仍然够。电池变了就要重算：15&nbsp;V 要 5 ÷ 15 ≈ 33%。</p>
      <h4>发热的公式怎么来的</h4>
      <ol>
        <li>1&nbsp;V，就是每 1 库仑电荷经过时，放出 1 焦耳的能量。</li>
        <li>1&nbsp;A，就是每秒经过 1 库仑。两个乘起来，就是每秒放出多少焦耳，也就是多少瓦：</li>
      </ol>
      <p className="prose-formula">发热 = 扛着的电压 × 电流</p>
      <p>成立的条件：管子扛下的能量全变成热，老式电源的管子就是这样。</p>
      <p>老式电源扛着 12 − 5 = 7&nbsp;V，灯的电流是 1&nbsp;A，发热 7 × 1 = 7&nbsp;W，比灯用掉的 5&nbsp;W 还多。本例的散热片每 1&nbsp;W 升 8&nbsp;°C，从 25&nbsp;°C 升到 25 + 7 × 8 = 81&nbsp;°C，足够把蛋煎熟。开关只热约 0.06&nbsp;W，升不到 1&nbsp;°C。</p>
      <p className="fine-print">4.5 到 5.5 V、每瓦升 8 °C，都只是本例的数。开关的发热怎么算，第 4 关讲。</p>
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
