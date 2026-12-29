import { MAIN_LESSONS } from '../data/course'
import { GLOSSARY } from '../data/glossary'
import { href } from '../lib/route'

export function StartPage() {
  return (
    <main className="gallery-wrap course-shell">
      <header className="gallery-hero">
        <div>
          <p className="gallery-kicker">教程</p>
          <h1 className="gallery-title" data-page-title tabIndex={-1}>
            开始前
          </h1>
          <p className="gallery-desc">动手之前，先花一分钟看完安全底线。</p>
        </div>
      </header>
      <div className="course-shell-grid">
        <section className="safety-note">
          <h2>安全底线</h2>
          <ul>
            <li>整套教程最高只用 15 V 直流，任何一步都不接市电。</li>
            <li>插座、充电器和电源适配器的内部，不要碰，也不要拆。</li>
            <li>不要用 3.7 V 锂电池做实验，短路时可能起火。</li>
            <li>改接线之前，先断电。</li>
            <li>闻到焦味或摸到发烫，马上断电，等它凉下来。</li>
            <li>电压低也可能烫伤或起火，不要让电源正负极碰在一起。</li>
          </ul>
        </section>
        <section className="planned-box">
          <h2>
            要准备的工具 <span className="planned-tag">待写</span>
          </h2>
          <p className="planned-line">计划：按课程列出工具、材料和大概花费</p>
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

export function GlossaryPage({ active }: { active?: string }) {
  return (
    <main className="gallery-wrap course-shell">
      <header className="gallery-hero">
        <div>
          <p className="gallery-kicker">教程</p>
          <h1 className="gallery-title" data-page-title tabIndex={-1}>
            术语表
          </h1>
          <p className="gallery-desc">先收录 {GLOSSARY.length} 个，会随课程一起增加。</p>
        </div>
      </header>
      <dl className="glossary">
        {GLOSSARY.map((term) => (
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
    </main>
  )
}
