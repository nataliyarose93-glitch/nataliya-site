import { useId, type ReactNode } from 'react'
import { LESSON_BY_ID, lessonCode, neighbours, partOf, SECTION_LABELS, type Lesson } from '../data/course'
import { GAME_IS_NOT_REAL, HAZARDS } from '../data/safety'
import { TESTS } from '../data/tests'
import { STAGE_BY_ID, stageCode } from '../data/workflow'
import { hasGame, LEVELS } from '../levels'
import { useProgress } from '../lib/progress'
import { href } from '../lib/route'
import { GameSlot } from './GameSlot'
import { Difficulty, StarRow } from './LevelMarks'

const SAFETY_LESSON = 'mains-safety'

function Links({ label, items }: { label: string; items: { href: string; text: string }[] }) {
  if (items.length === 0) return null
  return (
    <div className="lesson-stages">
      <span>{label}</span>
      {items.map((item) => (
        <a key={item.href} className="tag-badge tag-badge--link" href={item.href}>
          {item.text}
        </a>
      ))}
    </div>
  )
}

const Planned = ({ children }: { children: ReactNode }) => (
  <p className="planned-line">
    <span className="planned-tag">待写</span> {children}
  </p>
)

export function LessonPage({ lesson, section }: { lesson: Lesson; section?: string }) {
  const titleId = useId()
  const { stars, read } = useProgress()
  const { prev, next } = neighbours(lesson)
  const part = partOf(lesson)
  const content = LEVELS[lesson.id] ?? {}
  const hazard = lesson.hazard ? HAZARDS[lesson.hazard] : undefined
  const folded = section === 'example' || section === 'mistakes'

  return (
    <main className="sheet level" data-tone={part.tone} aria-labelledby={titleId}>
      <header className="level-head">
        <div className="sheet-eyebrow">
          <span className="code-badge">{lessonCode(lesson)}</span>
          <span className="tag-badge">{part.name}</span>
          <Difficulty lesson={lesson} />
          {hasGame(lesson.id) ? <StarRow stars={stars.get(lesson.id) ?? 0} /> : null}
          {read.has(lesson.id) ? <span className="read-mark">以前读过</span> : null}
        </div>
        <h1 id={titleId} className="sheet-title" data-page-title tabIndex={-1}>
          {lesson.title}
        </h1>
        <p className="level-mission">
          <span>任务</span>
          {lesson.game.mission}
        </p>
        {hazard ? (
          <p className="safety-banner safety-tag--never-alone">
            <strong>{hazard.label}</strong>
            {hazard.note}
            {GAME_IS_NOT_REAL}
            {lesson.id === SAFETY_LESSON ? null : (
              <>
                安全常识见
                <a className="text-link" href={href.lesson(SAFETY_LESSON)}>
                  {LESSON_BY_ID.get(SAFETY_LESSON)?.title}
                </a>
                。
              </>
            )}
          </p>
        ) : null}
      </header>

      <section id="section-game" className="card-anchor" aria-label={SECTION_LABELS.game}>
        <GameSlot lesson={lesson} />
      </section>

      <section id="section-found" className="card-anchor level-found" aria-labelledby={`${titleId}-found`}>
        <h2 id={`${titleId}-found`}>{SECTION_LABELS.found}</h2>
        {content.found ?? <Planned>{lesson.outline.found}</Planned>}
      </section>

      {content.do ? (
        <section id="section-do" className="card-anchor level-card" aria-labelledby={`${titleId}-do`}>
          <h2 id={`${titleId}-do`}>{SECTION_LABELS.do}</h2>
          {content.do}
        </section>
      ) : null}

      <details className="level-card level-more" open={folded || undefined}>
        <summary>想深入再看</summary>
        {(['example', 'mistakes'] as const).map((key) => (
          <section key={key} id={`section-${key}`} className="card-anchor">
            <h2>{SECTION_LABELS[key]}</h2>
            {content[key] ?? <Planned>{lesson.outline[key]}</Planned>}
          </section>
        ))}
        {lesson.stages.length > 0 ? (
          <section>
            <h2>相关内容</h2>
            <Links
              label="相关关卡"
              items={(lesson.needs ?? []).flatMap((id) => {
                const l = LESSON_BY_ID.get(id)
                return l ? [{ href: href.lesson(id), text: `${lessonCode(l)} ${l.title}` }] : []
              })}
            />
            <Links
              label="设计流程"
              items={lesson.stages.map((id) => ({
                href: href.stage(id),
                text: `${stageCode(id)} ${STAGE_BY_ID.get(id)?.name}`,
              }))}
            />
            <Links
              label="台架测试"
              items={TESTS.filter((t) => lesson.tests?.includes(t.id)).map((t) => ({
                href: href.test(t.id),
                text: t.name,
              }))}
            />
          </section>
        ) : null}
      </details>

      <nav className="lesson-nav" aria-label="上一关和下一关">
        <a href={prev ? href.lesson(prev.id) : href.learn}>
          <span>{prev ? `← 上一关 · ${lessonCode(prev)}` : '←'}</span>
          <strong>{prev ? prev.title : '关卡地图'}</strong>
        </a>
        <a href={next ? href.lesson(next.id) : href.learn}>
          <span>{next ? `下一关 · ${lessonCode(next)} →` : '→'}</span>
          <strong>{next ? next.title : '关卡地图'}</strong>
        </a>
      </nav>
    </main>
  )
}
