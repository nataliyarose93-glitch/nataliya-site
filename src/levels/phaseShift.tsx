import { lazy } from 'react'
import type { LevelContent } from './types'

export const PHASE_SHIFT: LevelContent = {
  Game: lazy(() => import('../games/phase-shift/ArmsGame')),
  found: (
    <div className="prose">
      <ol>
        <li>每只管子导通的时间不变，频率也不变，只改两个桥臂错开多少，就能调输出。</li>
        <li>负载越重，变压器原边的电流掉头越慢，每一推的开头没有输出。所以负载变重、输入变低，移相角都要加大。</li>
        <li>先松手的超前桥臂，有输出电感的电流帮忙，电压降得快。滞后桥臂只能靠串联电感里剩下的能量，负载一轻就不够用，最先丢掉软开关。</li>
      </ol>
    </div>
  ),
  example: (
    <div className="prose">
      <p>母线 400 V，匝比 5 : 1，100 kHz，半个周期就是 5 µs。满载 62.5 A，移相角 134°，串联电感 10 µH（包括漏感）。</p>
      <p className="prose-formula">丢掉的占空比 = 2 × 串联电感 × 输出电流 ÷（匝比 × 母线电压 × 半个周期）</p>
      <p>2 × 10 µH × 62.5 A ÷（5 × 400 V × 5 µs）= 12.5%。</p>
      <p className="prose-formula">有效占空比 = 移相角 ÷ 180° − 丢掉的占空比</p>
      <p>134 ÷ 180 − 0.125 ≈ 62%。</p>
      <p className="prose-formula">输出电压 ≈ 母线电压 ÷ 匝比 × 有效占空比 − 压降</p>
      <p>400 ÷ 5 × 0.62 − 1 ≈ 48.6 V。压降按 1 V 算；电路仿真是 48.1 V。</p>
      <p className="fine-print">适用于输出电感电流不断的移相全桥。数值都是举例，不是可以照着做的设计。</p>
    </div>
  ),
  mistakes: (
    <div className="prose">
      <ul>
        <li>只在满载下看软开关。负载一轻，滞后桥臂最先降不到 0，管子反而更热，要在最轻的常用负载下再测一次。</li>
        <li>轻载降不到 0，就一味加长死区。等过了最低点，电压又会升回来。很多控制芯片会跟着负载改死区。</li>
        <li>为了保住软开关，把串联电感加得很大。它也会让每一推的开头浪费更多，满载或输入低时，输出就上不去了。</li>
        <li>整流管只按算出来的电压选。漏感会和它的结电容振荡，尖峰可能高出很多，要留余量，常常还要加吸收电路。</li>
        <li>灯灭了就以为没电了。停机以后，母线电容里往往还有几百伏，可能致命，要按规程放电并实测确认。</li>
      </ul>
    </div>
  ),
}
