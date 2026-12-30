import { LESSON_BY_ID, MAIN_LESSONS, OPTIONAL_LESSONS, lessonCode } from '../data/course'
import { EXAMPLE, EXAMPLE_SPECS } from '../data/example'
import { GLOSSARY, type Term } from '../data/glossary'
import { GAME_IS_NOT_REAL } from '../data/safety'
import { href } from '../lib/route'

export function StartPage() {
  const safety = LESSON_BY_ID.get('mains-safety')!
  return (
    <main className="gallery-wrap course-shell">
      <header className="gallery-hero">
        <div>
          <p className="gallery-kicker">开关电源闯关</p>
          <h1 className="gallery-title" data-page-title tabIndex={-1}>
            开始前
          </h1>
          <p className="gallery-desc">怎么玩，有什么危险，关卡用的是哪个例子。</p>
        </div>
      </header>
      <div className="course-shell-grid">
        <section className="start-box">
          <h2>怎么玩</h2>
          <ul className="start-list">
            <li>每一关是一个小游戏。第一轮只调一个参数，后面每轮最多再加一个。</li>
            <li>过关得一到三颗星，点亮电源的一格。随时可以重玩，只记最好的一次。</li>
            <li>想知道背后的公式，展开“想深入再看”。</li>
            <li>
              主线不用买器件，也不用接线。只有选学的
              <a className="text-link" href={href.lesson(OPTIONAL_LESSONS[0].id)}>
                {OPTIONAL_LESSONS[0].title}
              </a>
              要动手，用的是干电池。
            </li>
          </ul>
        </section>
        <section className="safety-note safety-note--danger">
          <h2>安全提醒</h2>
          <ul>
            <li>示例设计接市电，内部有{EXAMPLE.bus} 的直流母线，碰到可能致命。</li>
            <li>{GAME_IS_NOT_REAL}</li>
            <li>关卡、设计流程和测试卡里讲的，都是工程师的做法。不要照着接线，也不要照着造这台电源。</li>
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
          <h2>关卡用的例子：{EXAMPLE.name}</h2>
          <dl className="example-specs">
            {EXAMPLE_SPECS.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className={value ? undefined : 'is-open'}>{value ?? '待定'}</dd>
              </div>
            ))}
          </dl>
          <p className="fine-print">首页可以选别的功率，看看结构怎么变；关卡里的数字都按这个例子算。这是教学用的通用设计，只参考公开的数据手册、应用笔记和教材。</p>
        </section>
      </div>
      <a className="btn-outline btn-solid course-shell-cta" href={href.lesson(MAIN_LESSONS[0].id)}>
        开始第一关 →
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
          <p className="gallery-kicker">开关电源闯关</p>
          <h1 className="gallery-title" data-page-title tabIndex={-1}>
            术语表
          </h1>
          <p className="gallery-desc">先收录 {GLOSSARY.length} 个，会随关卡一起增加。</p>
        </div>
      </header>
      <h2>开关电源</h2>
      <Terms terms={GLOSSARY.filter((t) => !t.basic)} active={active} />
      <h2>电路基础</h2>
      <Terms terms={GLOSSARY.filter((t) => t.basic)} active={active} />
    </main>
  )
}
