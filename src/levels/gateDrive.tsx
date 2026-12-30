import { lazy } from 'react'
import type { LevelContent } from './types'

export const GATE_DRIVE: LevelContent = {
  Game: lazy(() => import('../games/gate-drive/GateGame')),
  found: (
    <div className="prose">
      <ol>
        <li>管子开得快，发热少，但尖峰高；开得慢，尖峰低，但更烫。</li>
        <li>栅极电阻一变，关断也变慢，死区要重新留。</li>
        <li>对面一开，会把关着的这只栅极顶起来。顶过阈值，就是误开通。</li>
        <li>管子越热，阈值越低。关断时压到负压能挡住误开通，但栅极承受的负压有限。</li>
      </ol>
    </div>
  ),
  example: (
    <div className="prose">
      <p>一只管子的栅极电荷 50 nC，驱动从 −4 V 摆到 +15 V，每秒开关 20 万次（200 kHz）。栅极电阻 12 Ω，管子内部还有 3 Ω。</p>
      <p className="prose-formula">驱动功率 = 栅极电荷 × 电压摆幅 × 频率</p>
      <p>50 nC × 19 V × 200 kHz = 0.19 W。这是一只管子的，热都发在电阻和驱动芯片里。</p>
      <p className="prose-formula">最大驱动电流 ≈ 电压摆幅 ÷ 总电阻</p>
      <p>19 V ÷ 15 Ω ≈ 1.3 A。驱动芯片至少要给得出这么多，再留余量。</p>
      <p className="prose-formula">电压变化有多快 = 电压 ÷ 时间</p>
      <p>400 V 在 10 ns 里跳完，就是 40 V/ns。隔离驱动的抗共模瞬变能力（CMTI）要明显高过它。</p>
      <p className="fine-print">适用于硬开关的半桥。LLC 平时是软开关，但启动、短路或轻载时也可能变成硬开关，所以照样要防误开通。数值都是举例，不是设计值，要以管子和驱动芯片的手册为准。</p>
    </div>
  ),
  mistakes: (
    <div className="prose">
      <ul>
        <li>只看隔离耐压，没核对 CMTI。电压跳得太快，干扰会穿过隔离层，让驱动输出错的信号。</li>
        <li>只在室温下试误开通。管子热了阈值会低一两伏，冷的时候没事，热的时候就直通。</li>
        <li>照搬别的管子的驱动电压。硅、碳化硅和氮化镓的栅极，能承受的正负电压差很多。</li>
        <li>驱动离管子太远。走线的电感会让栅极来回振荡，冲过上下两头的极限。</li>
        <li>用普通探头夹在上管的栅极上量。地夹会把几百伏接到大地，炸管、触电都可能。要用光隔离探头或合适的高压差分探头，接线前先断电，等母线放完电，再量一遍确认没电。</li>
        <li>以为停机就安全了。母线电容里的电要过一阵才放完，放电电路也可能坏。</li>
      </ul>
    </div>
  ),
}
