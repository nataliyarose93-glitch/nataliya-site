import { useId, type ReactNode } from 'react'
import {
  LESSON_BY_ID,
  LESSON_SECTION_ORDER,
  lessonCode,
  neighbours,
  partOf,
  sectionLabel,
  type Lesson,
  type LessonSectionKey,
} from '../data/course'
import { HAZARDS } from '../data/safety'
import { TESTS } from '../data/tests'
import { STAGE_BY_ID, stageCode } from '../data/workflow'
import { toggleLesson, useDoneLessons } from '../lib/progress'
import { href } from '../lib/route'
import { IconCross, IconGear, IconList, IconMeter, IconProbe, IconScope } from './icons'
import { LED_LESSON } from './LedLesson'
import { LessonVideo } from './LessonVideo'
import { SectionStrip } from './SectionStrip'
import { CardShell } from './sectionViews'

/** Written sections by lesson. Anything missing here shows its one-line plan instead. */
const BODIES: Record<string, Partial<Record<LessonSectionKey, ReactNode>>> = {
  'first-led': LED_LESSON,
}

const SAFETY_LESSON = 'mains-safety'

const ICONS: Record<LessonSectionKey, ReactNode> = {
  figure: <IconScope />,
  key: <IconList />,
  example: <IconMeter />,
  do: <IconGear />,
  exercise: <IconProbe />,
  mistakes: <IconCross />,
}

const SPANS: Record<LessonSectionKey, string> = {
  figure: 'span-12',
  key: 'span-6',
  example: 'span-6',
  do: 'span-12',
  exercise: 'span-6',
  mistakes: 'span-6',
}

export function LessonPage({ lesson }: { lesson: Lesson }) {
  const titleId = useId()
  const done = useDoneLessons().has(lesson.id)
  const { prev, next } = neighbours(lesson)
  const part = partOf(lesson)
  const body = BODIES[lesson.id] ?? {}
  const hazard = lesson.hazard ? HAZARDS[lesson.hazard] : undefined
  const needs = (lesson.needs ?? []).flatMap((id) => LESSON_BY_ID.get(id) ?? [])
  const tests = TESTS.filter((t) => lesson.tests?.includes(t.id))

  return (
    <main className="sheet" data-tone={part.tone} aria-labelledby={titleId}>
      <header className="sheet-hero lesson-hero">
        <div className="sheet-hero-main">
          <div>
            <div className="sheet-eyebrow">
              <span className="code-badge">{lessonCode(lesson)}</span>
              <span className="tag-badge">{part.name}</span>
            </div>
            <h1 id={titleId} className="sheet-title" data-page-title tabIndex={-1}>
              {lesson.title}
            </h1>
            <p className="sheet-subtitle">学完你能{lesson.can}。</p>
            {hazard ? (
              <p className="safety-banner safety-tag--never-alone">
                <strong>{hazard.label}</strong>
                {hazard.note}
                {lesson.id === SAFETY_LESSON ? null : (
                  <>
                    安全常识见
                    <a className="text-link" href={href.lesson(SAFETY_LESSON)}>
                      高压安全
                    </a>
                    。
                  </>
                )}
              </p>
            ) : null}
          </div>

          {lesson.stages.length > 0 ? (
            <div className="lesson-stages">
              <span>对应设计流程</span>
              {lesson.stages.map((id) => (
                <a key={id} className="tag-badge tag-badge--link" href={href.stage(id)}>
                  {stageCode(id)} {STAGE_BY_ID.get(id)?.name}
                </a>
              ))}
            </div>
          ) : null}

          {needs.length > 0 ? (
            <div className="lesson-stages">
              <span>要用到</span>
              {needs.map((l) => (
                <a key={l.id} className="tag-badge tag-badge--link" href={href.lesson(l.id)}>
                  {lessonCode(l)} {l.title}
                </a>
              ))}
            </div>
          ) : null}

          {tests.length > 0 ? (
            <div className="lesson-stages">
              <span>对应测试</span>
              {tests.map((test) => (
                <a key={test.id} className="tag-badge tag-badge--link" href={href.test(test.id)}>
                  {test.name}
                </a>
              ))}
            </div>
          ) : null}

          <button
            type="button"
            className={`btn-outline lesson-done${done ? ' is-done' : ''}`}
            aria-pressed={done}
            onClick={() => toggleLesson(lesson.id)}
          >
            {done ? '✓ 已学完' : '标记为学完'}
          </button>
        </div>
        <LessonVideo lesson={lesson} />
      </header>

      <SectionStrip
        items={LESSON_SECTION_ORDER.map((key) => ({
          key,
          label: sectionLabel(lesson, key),
          href: href.lesson(lesson.id, key),
        }))}
      />

      <div className="sheet-grid">
        {LESSON_SECTION_ORDER.map((key, i) => {
          const written = body[key]
          return (
            <div
              key={key}
              id={`section-${key}`}
              className={`card-anchor ${SPANS[key]}${written ? '' : ' is-planned'}`}
            >
              <CardShell
                index={i + 1}
                label={sectionLabel(lesson, key)}
                icon={ICONS[key]}
                extra={written ? null : <span className="planned-tag">{key === 'figure' ? '待做' : '待写'}</span>}
              >
                {written ?? <p className="planned-line">计划：{lesson.outline[key]}</p>}
              </CardShell>
            </div>
          )
        })}
      </div>

      <nav className="lesson-nav" aria-label="上一课和下一课">
        <a href={prev ? href.lesson(prev.id) : href.learn}>
          <span>{prev ? `← 上一课 · ${lessonCode(prev)}` : '←'}</span>
          <strong>{prev ? prev.title : '课程目录'}</strong>
        </a>
        <a href={next ? href.lesson(next.id) : href.learn}>
          <span>{next ? `下一课 · ${lessonCode(next)} →` : '→'}</span>
          <strong>{next ? next.title : '课程目录'}</strong>
        </a>
      </nav>
    </main>
  )
}
