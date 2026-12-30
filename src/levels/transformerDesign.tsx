import { lazy } from 'react'
import type { LevelContent } from './types'

export const TRANSFORMER_DESIGN: LevelContent = {
  Game: lazy(() => import('../games/transformer-design/SandwichGame')),
  found: (
    <div className="prose">
      <ol>
        <li>圈数少，磁芯烫；圈数多，铜烫。换了排法，最合适的圈数也会变。</li>
        <li>原边和副边错开排，铜更凉，漏感更小。LLC 要用漏感时，就得留一些。</li>
        <li>绝缘先定死，剩下的地方才拿来放铜。省下几瓦，换不回一条命。</li>
      </ol>
    </div>
  ),
  example: (
    <div className="prose">
      <p>例子是一只 LLC 变压器：母线 400 V，输出 48 V、3 kW，频率 100 kHz。原边 24 圈，副边 3 圈，磁芯截面积 211 mm²。</p>
      <p className="prose-formula">匝比 = 原边电压 ÷ 副边电压</p>
      <p>副边绕组要比输出高一点，补上整流的压降，按 49 V 算：400 ÷ 49 ≈ 8.2，取 8。</p>
      <p className="prose-formula">最大磁密 = 副边电压 × 半个周期 ÷（2 × 副边圈数 × 截面积）</p>
      <p>49 V × 5 µs ÷（2 × 3 × 211 mm²）≈ 0.19 T。只绕 1 圈就是 0.58 T，铁氧体早就饱和了。式子里没有气隙，所以改气隙没有用。</p>
      <p className="prose-formula">励磁电感 ≈ 原边圈数² × 4π × 10⁻⁷ × 截面积 ÷ 气隙</p>
      <p>24² × 4π × 10⁻⁷ × 211 mm² ÷ 1.4 mm ≈ 109 µH。磁场在缝边会鼓出来，实际大约 126 µH。</p>
      <p className="prose-formula">外面的谐振电感 = 需要的谐振电感 − 漏感</p>
      <p>电路一共要 25 µH，变压器自己有 5 µH 漏感，外面再加 20 µH。</p>
      <p className="fine-print">
        磁密的式子适用于正负对称的方波电压。游戏只算 100 °C 时的稳定状态，没算引线、绕组两端和缝边的额外发热，真的变压器会更热。数值都是举例，不能照着做。
      </p>
    </div>
  ),
  mistakes: (
    <div className="prose">
      <ul>
        <li>为了省铜损，把原边和副边绕得太近。绝缘击穿时，400 V 会出现在 48 V 的输出上，碰到就可能丧命。</li>
        <li>只看中间那层绝缘。绕组两头、引出线和磁芯这几条路，也要隔得够远。标准也允许用几层薄胶带或三层绝缘线，但各有各的测试要求，不能自己凑。</li>
        <li>以为错开越多越好。漏感小了，外面的谐振电感就要加大；原副边挨得多，中间的电容也变大，高频干扰更容易窜过去。</li>
        <li>只按直流电阻算铜损。100 kHz 时，隔壁几层的磁场会在铜里带出涡流，发热可以是直流时的好几倍。</li>
        <li>怕饱和就加大气隙。储能电感可以这样做，这种变压器不行，要加圈数，或者换大一点的磁芯。</li>
      </ul>
    </div>
  ),
}
