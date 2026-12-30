import { LESSON_BY_ID, MAIN_LESSONS, OPTIONAL_LESSONS, lessonCode } from '../data/course'
import { EXAMPLE, EXAMPLE_SPECS } from '../data/example'
import { GLOSSARY, type Term } from '../data/glossary'
import { href } from '../lib/route'

export function StartPage() {
  const safety = LESSON_BY_ID.get('mains-safety')!
  return (
    <main className="gallery-wrap course-shell">
      <header className="gallery-hero">
        <div>
          <p className="gallery-kicker">大功率开关电源设计教程</p>
          <h1 className="gallery-title" data-page-title tabIndex={-1}>
            开始前
          </h1>
          <p className="gallery-desc">这套课怎么上，有什么危险，用哪一台电源做例子。</p>
        </div>
      </header>
      <div className="course-shell-grid">
        <section className="start-box">
          <h2>这套课怎么上</h2>
          <p>
            不用买器件，也不用搭电路。主线每课都靠仿真、计算和读波形来学。只有选学的
            <a className="text-link" href={href.lesson(OPTIONAL_LESSONS[0].id)}>
              {OPTIONAL_LESSONS[0].title}
            </a>
            要动手，用的是干电池。
          </p>
        </section>
        <section className="safety-note safety-note--danger">
          <h2>安全提醒</h2>
          <ul>
            <li>示例设计接市电，内部有{EXAMPLE.bus} 的直流母线，碰到可能致命。</li>
            <li>课里讲到的调试和测试，是工程师的做法，不要照着接线。</li>
            <li>断电以后，母线电容里仍可能有高压。</li>
            <li>不要拆开现成的电源、充电器或适配器来看。</li>
            <li>
              想知道工程师怎样防护，看
              <a className="text-link" href={href.lesson(safety.id)}>
                {lessonCode(safety)} {safety.title}
              </a>
              。
            </li>
          </ul>
        </section>
        <section className="start-box">
          <h2>贯穿全课的示例设计：{EXAMPLE.name}</h2>
          <dl className="example-specs">
            {EXAMPLE_SPECS.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className={value ? undefined : 'is-open'}>{value ?? '待定'}</dd>
              </div>
            ))}
          </dl>
          <p className="fine-print">这是教学用的通用设计，只参考公开的数据手册、应用笔记和教材。</p>
        </section>
        <section className="planned-box">
          <h2>
            要准备的软件 <span className="planned-tag">待写</span>
          </h2>
          <p className="planned-line">计划：列出能免费用的仿真软件和计算工具</p>
        </section>
        <section className="planned-box">
          <h2>
            建议的学习顺序 <span className="planned-tag">待写</span>
          </h2>
          <p className="planned-line">计划：每课先看视频，再拖动互动图，最后做仿真与计算</p>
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
          <p className="gallery-kicker">大功率开关电源设计教程</p>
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
