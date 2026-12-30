import { useEffect, useRef, type ReactNode } from 'react'
import { lessonCode, partOf, SECTION_LABELS } from '../data/course'
import { safetyOf } from '../data/safety'
import { TESTS, type TestCard } from '../data/tests'
import { TEST_TONES, type Tone } from '../data/tone'
import { PHASE_BY_ID, STAGE_SECTION_LABELS, stageCode, type Stage } from '../data/workflow'
import { href } from '../lib/route'
import type { Stars } from '../levels/types'
import type { Kind, LessonHit, StageHit } from '../lib/search'
import { LessonArt } from './lessonArt'
import { splitFlow, splitList } from './sectionViews'
import { StageArt } from './stageArt'
import { TestArt } from './testArt'

export const ALL_CATEGORY = '全部'

export const testCode = (test: TestCard) =>
  `LAB-${String(TESTS.indexOf(test) + 1).padStart(2, '0')}`

export type Pill = { name: string; count: number }

function PillBar({
  className,
  label,
  pills,
  active,
  onPick,
}: {
  className: string
  label: string
  pills: Pill[]
  active: string
  onPick: (name: string) => void
}) {
  return (
    <div className={className} role="toolbar" aria-label={label}>
      {pills.map((pill) => {
        const on = active === pill.name
        return (
          <button
            key={pill.name}
            type="button"
            className={`cat-pill${on ? ' is-on' : ''}`}
            aria-pressed={on}
            onClick={() => onPick(pill.name)}
          >
            <span>{pill.name}</span>
            <span className="cat-count">{pill.count}</span>
          </button>
        )
      })}
    </div>
  )
}

export type RailItem = {
  id: string
  href: string
  code: string
  tag: string
  name: string
  short: string
  tone?: Tone
  art: ReactNode
}

export type RailGroup = { title: string; items: RailItem[] }

export function stageRailItem({ stage, section, text }: StageHit): RailItem {
  return {
    id: `stage/${stage.id}`,
    href: href.stage(stage.id, section),
    code: stageCode(stage.id),
    tag: section ? STAGE_SECTION_LABELS[section] : (PHASE_BY_ID.get(stage.phase)?.name ?? ''),
    name: stage.name,
    short: text ?? stage.summary,
    tone: PHASE_BY_ID.get(stage.phase)?.tone,
    art: <StageArt id={stage.id} className="rail-thumb-svg" />,
  }
}

export function lessonRailItem({ lesson, section, text }: LessonHit, stars?: Stars): RailItem {
  return {
    id: `lesson/${lesson.id}`,
    href: href.lesson(lesson.id, section),
    code: lessonCode(lesson),
    tag: section ? SECTION_LABELS[section] : stars ? '★'.repeat(stars) : '',
    name: lesson.title,
    short: text ?? lesson.game.mission,
    tone: partOf(lesson).tone,
    art: <LessonArt lesson={lesson} className="rail-thumb-svg" />,
  }
}

export function testRailItem(test: TestCard): RailItem {
  return {
    id: `test/${test.id}`,
    href: href.test(test.id),
    code: testCode(test),
    tag: test.tag,
    name: test.name,
    short: test.short,
    tone: TEST_TONES[test.tag],
    art: <TestArt test={test} className="rail-thumb-svg" />,
  }
}

export function DirectoryRail({
  label,
  pills,
  pill,
  onPill,
  groups,
  activeId,
  query,
}: {
  label: string
  pills: Pill[]
  pill: string
  onPill: (name: string) => void
  groups: RailGroup[]
  activeId: string
  query: string
}) {
  const listRef = useRef<HTMLDivElement>(null)
  const filled = groups.filter((g) => g.items.length > 0)

  // Keep the open entry visible in the rail without moving the page itself.
  useEffect(() => {
    const list = listRef.current
    const item = list?.querySelector<HTMLElement>('[aria-current]')
    if (!list || !item) return
    const box = list.getBoundingClientRect()
    const at = item.getBoundingClientRect()
    if (at.top < box.top || at.bottom > box.bottom) {
      list.scrollTop += at.top - box.top - (box.height - at.height) / 2
    }
    if (at.left < box.left || at.right > box.right) {
      list.scrollLeft += at.left - box.left - (box.width - at.width) / 2
    }
  }, [activeId, query])

  // Results start at the first match, even when the open entry sits further along.
  useEffect(() => {
    if (query) listRef.current?.scrollTo({ left: 0, top: 0, behavior: 'instant' })
  }, [query])

  return (
    <aside className="rail" aria-label={label}>
      <PillBar
        className="rail-filters"
        label="筛选目录"
        pills={pills}
        active={pill}
        onPick={onPill}
      />

      <div className="rail-list" ref={listRef}>
        {filled.length === 0 ? <div className="rail-empty">没有匹配的条目</div> : null}
        {filled.map((group) => (
          <section key={group.title} className="rail-group" aria-label={group.title}>
            {groups.length > 1 ? (
              <p className="rail-group-title">
                <span>{group.title}</span>
                <span>{group.items.length}</span>
              </p>
            ) : null}
            {group.items.map((item) => {
              const on = item.id === activeId
              return (
                <a
                  key={item.id}
                  href={item.href}
                  className={`rail-item${on ? ' is-active' : ''}`}
                  data-tone={item.tone}
                  aria-current={on ? 'page' : undefined}
                >
                  <div className="rail-thumb" aria-hidden="true">
                    {item.art}
                  </div>
                  <div className="rail-meta">
                    <div className="rail-row">
                      <span className="rail-idx">{item.code}</span>
                      <span className="rail-tag">{item.tag}</span>
                    </div>
                    <p className="rail-name">{item.name}</p>
                    <p className="rail-short">{item.short}</p>
                  </div>
                </a>
              )
            })}
          </section>
        ))}
      </div>

      <div className="rail-foot">
        <span>↑ ↓ 切换条目</span>
        <span>/ 搜索</span>
      </div>
    </aside>
  )
}

export function StageCard({ stage, section, text }: StageHit) {
  return (
    <a
      className="gallery-card stage-card"
      data-tone={PHASE_BY_ID.get(stage.phase)?.tone}
      href={href.stage(stage.id, section)}
    >
      <div className="gallery-card-screen" aria-hidden="true">
        <StageArt id={stage.id} className="stage-card-svg" />
      </div>
      <div className="gallery-card-body">
        <div className="gallery-card-top">
          <span className="code-badge">{stageCode(stage.id)}</span>
          {stage.id === 'validation' ? (
            <span className="tag-badge">{TESTS.length} 项测试</span>
          ) : null}
        </div>
        <h3 className="gallery-card-name">{stage.name}</h3>
        {section && text ? (
          <p className="gallery-card-short">
            <span className="hit-where">{STAGE_SECTION_LABELS[section]}</span>
            {text}
          </p>
        ) : (
          <p className="gallery-card-short">{stage.summary}</p>
        )}
        <div className="gallery-card-foot">
          <span className="stage-card-outs">{outputsLine(stage)}</span>
          <span className="gallery-card-cta">进入 →</span>
        </div>
      </div>
    </a>
  )
}

const outputsLine = (stage: Stage) =>
  stage.outputs
    .slice(0, 2)
    .map((o) => o.replace(/（.+）/, ''))
    .join(' · ')

export function SafetyTag({ testId }: { testId: string }) {
  const { level, label } = safetyOf(testId)
  return <p className={`safety-tag safety-tag--${level}`}>{label}</p>
}

function LessonCard({ lesson, section, text }: LessonHit) {
  return (
    <a className="gallery-card" data-tone={partOf(lesson).tone} href={href.lesson(lesson.id, section)}>
      <div className="gallery-card-screen" aria-hidden="true">
        <LessonArt lesson={lesson} className="gallery-card-svg" />
      </div>
      <div className="gallery-card-body">
        <div className="gallery-card-top">
          <span className="code-badge">{lessonCode(lesson)}</span>
          <span className="tag-badge">{partOf(lesson).name}</span>
        </div>
        <h3 className="gallery-card-name">{lesson.title}</h3>
        <p className="gallery-card-short">
          {section ? <span className="hit-where">{SECTION_LABELS[section]}</span> : null}
          {text ?? lesson.game.mission}
        </p>
      </div>
    </a>
  )
}

function TestCardLink({ test, active }: { test: TestCard; active?: boolean }) {
  return (
    <a
      className={`gallery-card${active ? ' is-active' : ''}`}
      data-tone={TEST_TONES[test.tag]}
      href={href.test(test.id)}
    >
      <div className="gallery-card-screen" aria-hidden="true">
        <TestArt test={test} className="gallery-card-svg" />
      </div>
      <div className="gallery-card-body">
        <div className="gallery-card-top">
          <span className="code-badge">{testCode(test)}</span>
          <span className="tag-badge">{test.tag}</span>
        </div>
        <h3 className="gallery-card-name">{test.name}</h3>
        <SafetyTag testId={test.id} />
        <p className="gallery-card-short">{test.short}</p>
        <div className="gallery-card-foot">
          <span>
            {splitList(test.sections.equipment).length} 设备 ·{' '}
            {splitFlow(test.sections.steps).length} 步骤
          </span>
          <span className="gallery-card-cta">打开台架 →</span>
        </div>
      </div>
    </a>
  )
}

function ResultBlock({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  if (count === 0) return null
  return (
    <section className="result-block">
      <h2 className="result-title">
        {title} <span>{count}</span>
      </h2>
      <div className="gallery-grid">{children}</div>
    </section>
  )
}

export function OverviewGallery({
  categories,
  category,
  onCategory,
  items,
  lessonHits,
  stageHits,
  activeId,
}: {
  categories: Pill[]
  category: string
  onCategory: (cat: string) => void
  items: TestCard[]
  /** Lessons and stages matching the search box; empty when nothing is being searched. */
  lessonHits: LessonHit[]
  stageHits: StageHit[]
  activeId: string
}) {
  return (
    <main className="gallery-wrap">
      <header className="gallery-hero">
        <div>
          <p className="gallery-kicker">NATALIYA · LAB BENCH INDEX</p>
          <h1 className="gallery-title" data-page-title tabIndex={-1}>
            开关电源测试总览
          </h1>
          <p className="gallery-desc">
            共收录 {TESTS.length}{' '}
            项常用台架测试，涵盖开关动态、电源质量、整机验证与保护安规。它们是
            <a className="text-link" href={href.stage('validation')}>
              测试验证阶段
            </a>
            的展开，每项都注明与哪些设计阶段有关。
          </p>
        </div>

        <PillBar
          className="gallery-filters"
          label="按类别筛选"
          pills={categories}
          active={category}
          onPick={onCategory}
        />
      </header>

      {items.length === 0 ? (
        <div className="rail-empty">没有符合当前筛选条件的测试条目</div>
      ) : (
        <div className="gallery-grid">
          {items.map((test) => (
            <TestCardLink key={test.id} test={test} active={test.id === activeId} />
          ))}
        </div>
      )}

      <ResultBlock title="相关关卡" count={lessonHits.length}>
        {lessonHits.map((hit) => (
          <LessonCard key={hit.lesson.id} {...hit} />
        ))}
      </ResultBlock>
      <ResultBlock title="设计流程中的相关阶段" count={stageHits.length}>
        {stageHits.map((hit) => (
          <StageCard key={hit.stage.id} {...hit} />
        ))}
      </ResultBlock>
    </main>
  )
}

/** Replaces the page while something is typed in the search box, outside the workbench. */
export function SearchResults({
  query,
  order,
  lessons,
  stages,
  tests,
}: {
  query: string
  order: Kind[]
  lessons: LessonHit[]
  stages: StageHit[]
  tests: TestCard[]
}) {
  const blocks: Record<Kind, { title: string; cards: ReactNode[] }> = {
    lesson: {
      title: '关卡',
      cards: lessons.map((hit) => <LessonCard key={hit.lesson.id} {...hit} />),
    },
    stage: {
      title: '设计流程阶段',
      cards: stages.map((hit) => <StageCard key={hit.stage.id} {...hit} />),
    },
    test: {
      title: '测试条目',
      cards: tests.map((test) => <TestCardLink key={test.id} test={test} />),
    },
  }

  return (
    <main className="gallery-wrap">
      <header className="gallery-hero">
        <div>
          <p className="gallery-kicker">搜索</p>
          <h1 className="gallery-title" data-page-title tabIndex={-1}>
            “{query.trim()}”
          </h1>
          <p className="gallery-desc" aria-live="polite">
            找到 {lessons.length} 个关卡、{stages.length} 个阶段、{tests.length} 项测试。按 Enter
            打开第一条，按 Esc 清除搜索。
          </p>
        </div>
      </header>
      {order.map((kind) => (
        <ResultBlock key={kind} title={blocks[kind].title} count={blocks[kind].cards.length}>
          {blocks[kind].cards}
        </ResultBlock>
      ))}
      {lessons.length + stages.length + tests.length === 0 ? (
        <div className="rail-empty">没有匹配的内容，换一个关键词试试</div>
      ) : null}
    </main>
  )
}
