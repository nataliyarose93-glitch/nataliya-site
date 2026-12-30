import { BOARD_SPECS, EXAMPLE_BOARD } from '../data/board'
import { LESSON_BY_ID, MAIN_LESSONS, lessonCode } from '../data/course'
import { GLOSSARY, type Term } from '../data/glossary'
import { href } from '../lib/route'

export function StartPage() {
  const safety = LESSON_BY_ID.get('mains-safety')!
  return (
    <main className="gallery-wrap course-shell">
      <header className="gallery-hero">
        <div>
          <p className="gallery-kicker">开关电源设计教程</p>
          <h1 className="gallery-title" data-page-title tabIndex={-1}>
            开始前
          </h1>
          <p className="gallery-desc">先看安全底线，再看这套课要做的是哪一块板。</p>
        </div>
      </header>
      <div className="course-shell-grid">
        <section className="safety-note safety-note--danger">
          <h2>安全底线</h2>
          <ul>
            <li>示例板直接接 {EXAMPLE_BOARD.input}。通电时碰到原边会触电，可能致命。</li>
            <li>
              首次上电之前的课，动手做只用低压、仿真或断电操作。低压指不超过 15 V 的直流。
            </li>
            <li>
              通电之前，先学完
              <a className="text-link" href={href.lesson(safety.id)}>
                {lessonCode(safety)} {safety.title}
              </a>
              。
            </li>
            <li>接市电时，要有经验的人在场，不要一个人做。没有这样的人，就学到仿真和画板为止。</li>
            <li>断电以后，电容里仍可能有高压。先放电，再用万用表确认。</li>
            <li>不要拆开现成的充电器或电源适配器来练手。</li>
            <li>不要用 3.7 V 锂电池做实验，短路时可能起火。</li>
            <li>改接线之前，先断电。闻到焦味或发现冒烟，马上断电。</li>
          </ul>
        </section>
        <section className="board-box">
          <h2>贯穿全课的示例板：{EXAMPLE_BOARD.name}</h2>
          <dl className="board-specs">
            {BOARD_SPECS.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className={value ? undefined : 'is-open'}>{value ?? '待定'}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="planned-box">
          <h2>
            要准备的工具 <span className="planned-tag">待写</span>
          </h2>
          <p className="planned-line">计划：分成低压练习和接市电两张清单，写清哪些要借</p>
        </section>
        <section className="planned-box">
          <h2>
            怎么学这套课 <span className="planned-tag">待写</span>
          </h2>
          <p className="planned-line">计划：先看视频，再拖动互动图，最后动手</p>
        </section>
      </div>
      <a className="btn-outline btn-solid course-shell-cta" href={href.lesson(MAIN_LESSONS[0].id)}>
        开始第一课 →
      </a>
    </main>
  )
}

function Terms({ terms, active }: { terms: Term[]; active?: string }) {
  return (
    <dl className="glossary">
      {terms.map((term) => (
        <div
          key={term.id}
          id={`section-${term.id}`}
          className={`card-anchor glossary-item${term.id === active ? ' is-active' : ''}`}
        >
          <dt>
            <a href={href.glossary(term.id)}>{term.name}</a>
          </dt>
          <dd>{term.meaning}</dd>
        </div>
      ))}
    </dl>
  )
}

export function GlossaryPage({ active }: { active?: string }) {
  return (
    <main className="gallery-wrap course-shell">
      <header className="gallery-hero">
        <div>
          <p className="gallery-kicker">开关电源设计教程</p>
          <h1 className="gallery-title" data-page-title tabIndex={-1}>
            术语表
          </h1>
          <p className="gallery-desc">先收录 {GLOSSARY.length} 个，会随课程一起增加。</p>
        </div>
      </header>
      <h2>开关电源</h2>
      <Terms terms={GLOSSARY.filter((t) => !t.basic)} active={active} />
      <h2>电路基础</h2>
      <Terms terms={GLOSSARY.filter((t) => t.basic)} active={active} />
    </main>
  )
}
