import {
  COURSE,
  MAIN_LESSONS,
  OPTIONAL_LESSONS,
  lessonCode,
  type CoursePart,
  type Lesson,
} from '../data/course'
import { STAGE_BY_ID } from '../data/workflow'
import { useDoneLessons } from '../lib/progress'
import { href } from '../lib/route'
import { LessonArt } from './lessonArt'

function LessonRow({ lesson, part, done }: { lesson: Lesson; part: CoursePart; done: boolean }) {
  return (
    <li>
      <a className={`lesson-row${done ? ' is-done' : ''}`} href={href.lesson(lesson.id)}>
        <span className="lesson-row-no">{lessonCode(lesson)}</span>
        <span className="rail-thumb" aria-hidden="true">
          <LessonArt lesson={lesson} className="rail-thumb-svg" />
        </span>
        <span className="lesson-row-text">
          <strong>{lesson.title}</strong>
          <span>学完你能{lesson.can}</span>
        </span>
        {part.id === 'practice' ? (
          <span className="lesson-row-stage">
            {lesson.stages.map((id) => STAGE_BY_ID.get(id)?.name).join('、')}阶段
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
          <div key={part.id} className="course-panel-row">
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
            <p className="course-panel-note">{part.note}</p>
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
          <p className="gallery-kicker">硬件入门教程</p>
          <h1 className="flow-title" data-page-title tabIndex={-1}>
            从一只电容，
            <br />
            到一块自己的电源板
          </h1>
          <p className="sheet-subtitle">
            先看懂降压电源的原理，再跟着一块 12 V 转 5 V 的板子，从需求走到评审。每课先看视频，再动手。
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
              有基础？看工作流程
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
        {COURSE.map((part) => (
          <section key={part.id} className="course-part" aria-label={part.name}>
            <header className="phase-head">
              <span className="phase-idx">{part.optional ? '选学' : `${part.lessons.length} 课`}</span>
              <strong>{part.name}</strong>
              <span className="phase-note">{part.note}</span>
            </header>
            <ol className="lesson-list">
              {part.lessons.map((lesson) => (
                <LessonRow key={lesson.id} lesson={lesson} part={part} done={done.has(lesson.id)} />
              ))}
            </ol>
          </section>
        ))}
      </section>
    </main>
  )
}
