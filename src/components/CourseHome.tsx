import {
  COURSE,
  MAIN_LESSONS,
  OPTIONAL_LESSONS,
  lessonCode,
  type Lesson,
} from '../data/course'
import { EXAMPLE } from '../data/example'
import { STAGE_BY_ID } from '../data/workflow'
import { useDoneLessons } from '../lib/progress'
import { href } from '../lib/route'
import { LessonArt } from './lessonArt'

function LessonRow({ lesson, done }: { lesson: Lesson; done: boolean }) {
  return (
    <li>
      <a className={`lesson-row${done ? ' is-done' : ''}`} href={href.lesson(lesson.id)}>
        <span className="lesson-row-no">{lessonCode(lesson)}</span>
        <span className="rail-thumb" aria-hidden="true">
          <LessonArt lesson={lesson} className="rail-thumb-svg" />
        </span>
        <span className="lesson-row-text">
          <strong>
            {lesson.title}
            {lesson.hazard ? <em className="hazard-tag">高压</em> : null}
          </strong>
          <span>学完你能{lesson.can}</span>
        </span>
        {lesson.stages[0] ? (
          <span className="lesson-row-stage">
            {STAGE_BY_ID.get(lesson.stages[0])?.name}
          </span>
        ) : null}
        <span className="lesson-row-state">{done ? '✓ 已学完' : '打开 →'}</span>
      </a>
    </li>
  )
}

function ProgressPanel({ done }: { done: ReadonlySet<string> }) {
  const finished = MAIN_LESSONS.filter((l) => done.has(l.id)).length
  return (
    <div className="oled-monitor">
      <div className="oled-header">
        <span>学习进度</span>
        <span className="oled-status">
          {finished} / {MAIN_LESSONS.length}
        </span>
      </div>
      <div className="course-panel">
        {COURSE.map((part) => (
          <div key={part.id} className="course-panel-row" data-tone={part.tone}>
            <p>
              <strong>{part.name}</strong>
              <span>
                {part.lessons.length} 课{part.optional ? ' · 选学' : ''}
              </span>
            </p>
            <div className="course-cells" aria-hidden="true">
              {part.lessons.map((l) => (
                <i key={l.id} className={done.has(l.id) ? 'is-done' : undefined} />
              ))}
            </div>
          </div>
        ))}
        <p className="fine-print">进度只保存在本机浏览器中。</p>
      </div>
    </div>
  )
}

export function CourseHome() {
  const done = useDoneLessons()
  const next = MAIN_LESSONS.find((l) => !done.has(l.id)) ?? MAIN_LESSONS[0]
  const started = MAIN_LESSONS.some((l) => done.has(l.id))

  return (
    <main className="gallery-wrap flow-home">
      <header className="sheet-hero flow-hero">
        <div className="flow-hero-copy">
          <p className="gallery-kicker">大功率开关电源设计教程</p>
          <h1 className="flow-title" data-page-title tabIndex={-1}>
            学会设计一台
            <br />
            {EXAMPLE.name}
          </h1>
          <p className="sheet-subtitle">
            从电容和开关管讲起，推到 PFC 和全桥 LLC，再走完选型、版图和验证。不用做实物，靠仿真、计算和读波形来学。懂欧姆定律就能开始。
          </p>
          <div className="flow-ctas">
            <a className="btn-outline btn-solid" href={href.lesson(next.id)}>
              {started ? `继续：${lessonCode(next)} ${next.title}` : `从${lessonCode(next)}开始`} →
            </a>
            {OPTIONAL_LESSONS[0] ? (
              <a className="btn-outline" href={href.lesson(OPTIONAL_LESSONS[0].id)}>
                零基础？先补一课
              </a>
            ) : null}
            <a className="btn-outline" href={href.workflow}>
              有基础？看设计流程
            </a>
          </div>
        </div>
        <ProgressPanel done={done} />
      </header>

      <section id="section-course" className="card-anchor flow-board" aria-labelledby="course-title">
        <div className="course-head">
          <h2 id="course-title" className="result-title">
            课程目录 <span>主线 {MAIN_LESSONS.length} 课</span>
          </h2>
          <p>
            第一次来，先看<a className="text-link" href={href.start}>开始前</a>。遇到不懂的词，查
            <a className="text-link" href={href.glossary()}>术语表</a>。
          </p>
        </div>
        <p className="example-strip">
          <strong>贯穿全课的示例设计</strong>
          <span>
            {EXAMPLE.input}输入，{EXAMPLE.topology}，隔离 {EXAMPLE.outputVolts} 输出，{EXAMPLE.power}
            。其余参数待定。
          </span>
          <a className="text-link" href={href.start}>
            看参数和安全提醒
          </a>
        </p>
        {COURSE.map((part) => (
          <section key={part.id} className="course-part" data-tone={part.tone} aria-label={part.name}>
            <header className="phase-head">
              <span className="phase-idx">{part.optional ? '选学' : `${part.lessons.length} 课`}</span>
              <strong>{part.name}</strong>
              <span className="phase-note">{part.note}</span>
            </header>
            <ol className="lesson-list">
              {part.lessons.map((lesson) => (
                <LessonRow key={lesson.id} lesson={lesson} done={done.has(lesson.id)} />
              ))}
            </ol>
          </section>
        ))}
      </section>
    </main>
  )
}
