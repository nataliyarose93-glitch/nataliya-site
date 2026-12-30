import { lazy } from 'react'
import type { LevelContent } from './types'

export const PFC: LevelContent = {
  Game: lazy(() => import('../games/pfc/ConcertGame')),
  found: (
    <div className="prose">
      <ol>
        <li>功率相同，电流越像电压的形状，电流就越小，电线也越凉。</li>
        <li>进来的功率比用掉的多，母线电压上升；少了就下降。</li>
        <li>电网电压越低，同样的功率要的电流越大。</li>
      </ol>
    </div>
  ),
  example: (
    <div className="prose">
      <p>一台 3 kW 的电源，插座要给多大电流？先加上损耗，再除以电压。功率因数记作 PF。</p>
      <p className="prose-formula">输入电流 = 输出功率 ÷（效率 × 输入电压 × PF）</p>
      <p>假设效率 95%，PF 0.99，输入 220 V：</p>
      <p className="prose-formula">3000 ÷（0.95 × 220 × 0.99）= 14.5 A</p>
      <p>电网掉到 187 V（低 15%）时：</p>
      <p className="prose-formula">3000 ÷（0.95 × 187 × 0.99）= 17.1 A，峰值再乘 1.414，约 24 A</p>
      <p>17.1 A 已经超过 16 A 插座。要么换更大的供电，要么在低电压时少输出一些。</p>
      <p>不做 PFC，PF 只有 0.65 左右，220 V 时就要 22 A。</p>
      <p className="fine-print">效率和 PF 是常见水平的假设值。峰值还没有算开关带来的纹波。</p>
    </div>
  ),
  mistakes: (
    <div className="prose">
      <ul>
        <li>只核对 220 V。电流最大的时候，是输入电压最低的时候。整流桥、线圈和开关管都要按那时来选。</li>
        <li>以为母线可以低于电网的峰值。220 V 交流的峰值约 311 V，再低，电就绕过开关直接灌进来，电流也管不住了。</li>
        <li>以为断电就安全了。母线电容断电后还存着约 400 V，足以致命。</li>
        <li>让控制器太快地去压平母线。母线本来就随电网一起起伏，硬要压平，输入电流又会变形。</li>
      </ul>
    </div>
  ),
}
