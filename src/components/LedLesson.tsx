import type { ReactNode } from 'react'
import type { LessonSectionKey } from '../data/course'
import { href } from '../lib/route'

const Term = ({ id, children }: { id: string; children: ReactNode }) => (
  <a className="text-link" href={href.glossary(id)}>
    {children}
  </a>
)

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="prose-table">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const Answer = ({ question, children }: { question: string; children: ReactNode }) => (
  <li>
    <p>{question}</p>
    <details>
      <summary>看答案</summary>
      {children}
    </details>
  </li>
)

export const LED_LESSON: Partial<Record<LessonSectionKey, ReactNode>> = {
  key: (
    <div className="prose">
      <ol>
        <li>电要走完一圈，灯才会亮。</li>
        <li>电压推着电走，电流是流过的多少，电阻负责阻挡。</li>
        <li>
          <strong>电压不变时，电阻越大，电流越小。</strong>
        </li>
      </ol>
      <details>
        <summary>展开细讲</summary>
        <h4>电要走完一圈</h4>
        <p>
          打开手电筒，电从电池的正极（＋）出发，经过灯，再回到负极（−），刚好走完一圈。这一圈叫
          <Term id="loop">回路</Term>。圈上任何一处断开，整圈的电都会停下来。开关做的就是这件事。
        </p>
        <h4>电压：推着电走的那股劲</h4>
        <p>
          水塔越高，水压越大，水就越有劲往下流。电池也有这样一股劲，叫<Term id="voltage">电压</Term>
          。一节普通 5 号碱性电池标的是 1.5 V，三节首尾相接，就是 4.5 V。电压说的总是两个点之间的差别。
        </p>
        <h4>电流：每秒流过多少电</h4>
        <p>
          每秒流过的电越多，<Term id="current">电流</Term>就越大。1 A 对一颗小灯来说太大了，所以常用毫安，1 A
          等于 1000 mA。
        </p>
        <h4>电阻：给电流设一道关</h4>
        <p>
          水管越细，水越难流过去。电路里的这种阻挡，叫<Term id="resistance">电阻</Term>
          。专门用来挡电流的小零件，名字也叫“电阻”。
        </p>
        <p>水管只是一个比方，有一处不像：水管断了，水会流出来；电线断了，电不会洒一地，它只是停住。</p>
        <h4>LED 为什么要带一个电阻</h4>
        <p>
          <Term id="led">LED</Term> 只能单向通电，接反了就不亮。它也管不住自己的电流：红色 LED 两端的电压到 2 V
          左右就会亮，再往上加一点点，电流会一下子冲得很高，把它烧坏。所以要接上一个电阻，替它把电流限制住。
        </p>
      </details>
    </div>
  ),

  example: (
    <div className="prose">
      <p className="prose-formula">电流 ≈（电池电压 − LED 电压）÷ 电阻</p>
      <p>用 330 Ω 时：（4.5 V − 1.9 V）÷ 330 Ω ≈ 8 mA。</p>
      <Table
        head={['电阻', '流过 LED 的电流（参考）']}
        rows={[
          ['330 Ω', '约 8 mA'],
          ['1 kΩ', '约 2.6 mA'],
          ['10 kΩ', '约 0.3 mA'],
        ]}
      />
      <p className="fine-print">按 4.5 V 电池、LED 两端约 1.9 V 估算，你手上的会有一些出入。</p>
    </div>
  ),

  do: (
    <div className="prose">
      <div className="safety-note">
        <h4>动手前，先看这几条</h4>
        <ul>
          <li>只用普通的 5 号碱性电池，或者 1.2 V 的镍氢充电电池。</li>
          <li>
            <strong>不要用标着 14500、3.7 V 的锂电池。</strong>
            它和 5 号电池一样大，电压却高得多，短路时也更危险。也不要用充电宝或手机电池代替。
          </li>
          <li>
            电池盒的红线和黑线，<strong>不要直接碰在一起</strong>。这叫<Term id="short">短路</Term>
            ，电线和电池会很快发烫。
          </li>
          <li>每次插拔零件之前，先关掉电池盒的开关。</li>
          <li>闻到焦味，或者摸到零件发烫，马上关开关。如果发烫的是电池，先别用手去拿，等它凉下来。</li>
          <li>未成年人请和大人一起做。</li>
        </ul>
        <p>
          三节干电池只有 4.5 V。皮肤干燥、没有伤口时，碰到它不会触电。但这只适用于干电池。
          <strong>墙上的插座、充电器和电源适配器的内部，任何时候都不要碰，也不要拆。</strong>
        </p>
      </div>

      <h4>准备这些东西</h4>
      <Table
        head={['东西', '数量', '说明']}
        rows={[
          ['5 号碱性电池', '3 节', '同一个牌子，新旧一致'],
          ['三节 5 号电池盒', '1 个', '选带开关、带引线的'],
          ['面包板', '1 块', '选 400 孔、印有数字和字母的'],
          ['5 mm 红色 LED', '1 颗', '建议多备几颗。先别用蓝色或白色'],
          ['电阻 330 Ω', '1 个', '没有的话，用 220 Ω 也行，会稍亮一点'],
          ['电阻 1 kΩ、10 kΩ', '各 1 个', '先相信包装袋上的标签'],
        ]}
      />

      <h4>第 1 步：认一认零件</h4>
      <p>
        <strong>LED</strong> 有两条腿，长腿接正极那边，短腿接负极那边。腿被剪齐了，就看塑料底边，平的那侧是短腿。
        <strong>电阻</strong>不分正反，怎么插都行。
      </p>
      <p>
        <strong>
          <Term id="breadboard">面包板</Term>
        </strong>
        上，同一个数字旁边的 a、b、c、d、e 五个孔，在里面是连通的。5 和 6 之间不连通，中间凹槽的两边也不连通。
        最外侧标着红线、蓝线的长条孔，今天先不用。有的板子只印 1、5、10、15，那么 11 就是紧挨着 10、靠 15
        那边的一格。
      </p>

      <h4>第 2 步：搭电路</h4>
      <p>先确认电池盒的开关是关的，再照着下面插：</p>
      <Table
        head={['零件', '一头插这里', '另一头插这里']}
        rows={[
          ['电池盒红线（＋）', '5a', ''],
          ['330 Ω 电阻', '5c', '10c'],
          [
            'LED',
            <>
              <strong>长腿</strong> 10e
            </>,
            <>
              <strong>短腿</strong> 11e
            </>,
          ],
          ['电池盒黑线（−）', '11a', ''],
        ]}
      />
      <p>用手指顺着走一遍：红线 → 电阻 → LED 长腿 → LED 短腿 → 黑线。中间没有断开，这就是一个回路。</p>

      <h4>第 3 步：开灯前，查三件事</h4>
      <ol>
        <li>红线和黑线的金属头没有碰在一起。</li>
        <li>从红线走到 LED，中间一定经过了电阻。</li>
        <li>LED 长腿在 10e，短腿在 11e。</li>
      </ol>
      <p>都对？打开开关。灯亮了，这是你搭出来的第一个电路。</p>

      <h4>第 4 步：换电阻，看亮度</h4>
      <p>
        每次都按同样的顺序：<strong>关开关 → 换电阻 → 开开关</strong>。依次用 330 Ω、1 kΩ 和 10 kΩ，都插在 5c
        和 10c。电池没换，电阻越大，灯越暗。10 kΩ 时会很暗，用手挡一挡周围的光再看。
      </p>

      <h4>第 5 步：把 LED 反过来</h4>
      <p>
        关掉开关，换回 330 Ω。把 LED 掉个头：长腿插 11e，短腿插 10e。打开开关，灯不亮。它没有坏，只是这个方向不让电通过。
      </p>
      <p>
        这一步用三节干电池做没有问题。不要再多加电池，常见 5 mm LED 能承受的反向电压一般只有 5 V。
      </p>
      <p>做完以后关掉开关。如果几天内不用，把电池取出来。</p>
    </div>
  ),

  exercise: (
    <ol className="prose prose-quiz">
      <Answer question="20 mA 等于多少 A？">
        <p>0.02 A。1 A 等于 1000 mA，所以用 20 除以 1000。</p>
      </Answer>
      <Answer question="电池不变，把 1 kΩ 的电阻换成 2 kΩ，灯会变亮还是变暗？">
        <p>变暗。电压没变，电阻变大，电流就变小。</p>
      </Answer>
      <Answer question="把电阻从 LED 的前面挪到后面，灯还能正常亮吗？LED 会不会烧坏？">
        <p>
          能正常亮，也不会烧坏。这一圈只有一条路，流过电阻和 LED 的电流一样大，所以电阻放在哪边都能把电流限制住。
        </p>
      </Answer>
      <Answer question="有人说：“电流经过 LED 时被用掉了，所以回到电池的电流会少一些。”对吗？">
        <p>
          不对。只有一条路时，处处的电流都一样大。真正用掉的是电池里存的能量，它变成了光和热。
        </p>
      </Answer>
    </ol>
  ),

  mistakes: (
    <div className="prose">
      <h4>灯不亮时，先关开关，再照着查</h4>
      <Table
        head={['可能的原因', '怎么办']}
        rows={[
          ['LED 插反了', '掉个头再试。这是最常见的原因'],
          ['零件插错了一格', '对照接线表，一个孔一个孔地数'],
          ['线头没插到底', '拔出来再插，要感觉到被夹住'],
          ['电池装反了一节', '看电池盒里的 ＋ 和 −，三节都要对上'],
          ['LED 已经坏了', '换一颗新的'],
        ]}
      />
      <h4>还有两个错误，要特别留心</h4>
      <ul>
        <li>
          <strong>忘了接电阻，把 LED 直接接到电池上。</strong>
          它会猛亮一下，接着变暗或者彻底不亮，还可能发烫。
        </li>
        <li>
          <strong>把电阻的两条腿插在同一组孔里，比如 5b 和 5c。</strong>
          这两个孔本来就连通，电阻等于没接上。
        </li>
      </ul>
    </div>
  ),
}
