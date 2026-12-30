import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react'
import { CourseHome } from './components/CourseHome'
import { GlossaryPage, StartPage } from './components/CourseShells'
import {
  ALL_CATEGORY,
  DirectoryRail,
  OverviewGallery,
  SearchResults,
  lessonRailItem,
  stageRailItem,
  testRailItem,
} from './components/IndexBench'
import { LessonPage } from './components/LessonPage'
import { ReadingDeck } from './components/ReadingDeck'
import { StageSheet } from './components/StageSheet'
import { WorkflowHome } from './components/WorkflowHome'
import { COURSE, LESSONS, partOf } from './data/course'
import { TESTS } from './data/tests'
import { PHASES, PHASE_BY_ID, STAGES } from './data/workflow'
import { useProgress } from './lib/progress'
import {
  applyScroll,
  href,
  parse,
  replaceRoute,
  scrollToSection,
  useRoute,
  type Route,
} from './lib/route'
import {
  kindOrder,
  normalizeQuery,
  searchLessons,
  searchStages,
  searchTests,
  type Kind,
} from './lib/search'
import './styles/lab.css'
import './styles/workflow.css'
import './styles/course.css'

type ThemeMode = 'dark' | 'light'

/** Written only when the visitor picks a theme; `index.html` reads it before the first paint. */
const THEME_STORAGE_KEY = 'nataliya-theme-choice'

const getInitialTheme = (): ThemeMode =>
  document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'

function titleOf(route: Route) {
  switch (route.view) {
    case 'lesson':
      return `${route.lesson.title} · 电源闯关 · Nataliya`
    case 'start':
      return '开始前 · 电源闯关 · Nataliya'
    case 'glossary':
      return '术语表 · 电源闯关 · Nataliya'
    case 'workflow':
      return '开关电源设计流程 · Nataliya'
    case 'stage':
      return `${route.stage.name} · 开关电源设计流程 · Nataliya`
    case 'test':
      return `${route.test.name} · 台架测试 · Nataliya`
    case 'tests':
      return '测试总览 · Nataliya'
    case 'missing':
      return '页面不存在 · Nataliya'
    default:
      return 'Nataliya · 开关电源闯关'
  }
}

/** Identifies the open page: section links within it keep the same key. */
function pageKeyOf(route: Route) {
  if (route.view === 'lesson') return `lesson/${route.lesson.id}`
  if (route.view === 'stage') return `stage/${route.stage.id}`
  if (route.view === 'test') return `test/${route.test.id}`
  return route.view
}

const countBy = (names: string[]) => {
  const counts = new Map<string, number>()
  for (const n of names) counts.set(n, (counts.get(n) ?? 0) + 1)
  return [
    { name: ALL_CATEGORY, count: names.length },
    ...Array.from(counts, ([name, count]) => ({ name, count })),
  ]
}

const KIND_OF_VIEW: Partial<Record<Route['view'], Kind>> = {
  stage: 'stage',
  workflow: 'stage',
  test: 'test',
  tests: 'test',
}

const KIND_TITLES: Record<Kind, string> = { lesson: '关卡', stage: '设计流程', test: '台架测试' }
const RAIL_LABELS: Record<Kind, string> = { lesson: '关卡目录', stage: '设计流程目录', test: '测试目录' }

const PART_PILLS = [
  { name: ALL_CATEGORY, count: LESSONS.length },
  ...COURSE.map((p) => ({ name: p.name, count: p.lessons.length })),
]
const CATEGORIES = countBy(TESTS.map((t) => t.tag))
const PHASE_PILLS = [
  { name: ALL_CATEGORY, count: STAGES.length },
  ...PHASES.map((p) => ({
    name: p.name,
    count: STAGES.filter((s) => s.phase === p.id).length,
  })),
]

export default function App() {
  const { route, hash } = useRoute()
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme)
  const [category, setCategory] = useState<string>(ALL_CATEGORY)
  const [phase, setPhase] = useState<string>(ALL_CATEGORY)
  const [part, setPart] = useState<string>(ALL_CATEGORY)
  const [query, setQuery] = useState<string>('')
  const [lastTestId, setLastTestId] = useState<string>(TESTS[0].id)
  const searchRef = useRef<HTMLInputElement>(null)

  const { stars } = useProgress()

  const page = pageKeyOf(route)
  const title = titleOf(route)
  const section = 'section' in route ? route.section : undefined
  const lastPage = useRef<string | null>(null)

  if (route.view === 'test' && route.test.id !== lastTestId) setLastTestId(route.test.id)

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // ignore storage errors
    }
  }

  useLayoutEffect(() => {
    applyScroll(section, lastPage.current === page ? 'auto' : 'instant')
  }, [hash, section, page])

  useEffect(() => {
    document.title = title
    const changed = lastPage.current !== null && lastPage.current !== page
    lastPage.current = page
    if (changed) {
      document
        .querySelector<HTMLElement>('[data-page-title]')
        ?.focus({ preventScroll: true })
    }
  }, [page, title])

  const q = normalizeQuery(query)
  const own = KIND_OF_VIEW[route.view] ?? 'lesson'
  const order = useMemo(() => (q ? kindOrder(q, own) : [own]), [q, own])
  const lessonHits = useMemo(() => searchLessons(q), [q])
  const stageHits = useMemo(() => searchStages(q), [q])
  const testHits = useMemo(() => searchTests(q), [q])

  const shownLessons = useMemo(
    () =>
      lessonHits.filter(
        ({ lesson }) => own !== 'lesson' || part === ALL_CATEGORY || partOf(lesson).name === part,
      ),
    [lessonHits, own, part],
  )
  const shownStages = useMemo(
    () =>
      stageHits.filter(
        ({ stage }) =>
          own !== 'stage' ||
          phase === ALL_CATEGORY ||
          PHASE_BY_ID.get(stage.phase)?.name === phase,
      ),
    [stageHits, own, phase],
  )
  const shownTests = useMemo(
    () =>
      testHits.filter((t) => own !== 'test' || category === ALL_CATEGORY || t.tag === category),
    [testHits, own, category],
  )

  // The rail lists its own kind, plus the other kinds while searching.
  const groups = useMemo(() => {
    const items = {
      lesson: shownLessons.map((hit) => lessonRailItem(hit, stars.get(hit.lesson.id))),
      stage: shownStages.map(stageRailItem),
      test: shownTests.map(testRailItem),
    }
    return order.map((kind) => ({ title: KIND_TITLES[kind], items: items[kind] }))
  }, [order, shownLessons, shownStages, shownTests, stars])

  const rail = {
    lesson: { pills: PART_PILLS, pill: part, onPill: setPart },
    stage: { pills: PHASE_PILLS, pill: phase, onPill: setPhase },
    test: { pills: CATEGORIES, pill: category, onPill: setCategory },
  }[own]

  const inWorkbench =
    route.view === 'lesson' || route.view === 'stage' || route.view === 'test'
  const railItems = useMemo(() => groups.flatMap((g) => g.items), [groups])

  // ← → on a test follow the filtered list, or the full one when it is filtered out.
  const activeTest = route.view === 'test' ? route.test : undefined
  const pagerTests = activeTest && shownTests.includes(activeTest) ? shownTests : TESTS
  const testIndex = activeTest ? pagerTests.indexOf(activeTest) : -1
  const openTest = (index: number) => {
    window.location.hash = href.test(pagerTests[index].id)
  }

  const openFirstResult = () => {
    if (!q) return
    const first = railItems[0]
    if (!first) return
    searchRef.current?.blur()
    window.location.hash = first.href
  }

  const onClick = (e: MouseEvent) => {
    const link = (e.target as Element).closest('a')
    if (!link?.hash.startsWith('#/')) return
    // These pages would otherwise be replaced by the search results.
    const next = parse(link.hash).view
    if (!['lesson', 'stage', 'test', 'tests'].includes(next)) setQuery('')
    // Re-clicking the current link fires no hashchange, so scroll explicitly.
    if (link.hash === window.location.hash) scrollToSection(section)
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const inInput =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA'
      // A game may use any key for its own controls.
      if (e.defaultPrevented || target?.closest('.game-slot')) return

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchRef.current?.focus()
        return
      }

      if (e.key === '/' && !inInput) {
        e.preventDefault()
        searchRef.current?.focus()
        return
      }

      if (e.key === 'Escape' && target === searchRef.current) {
        if (query) {
          setQuery('')
        } else {
          searchRef.current?.blur()
        }
        return
      }

      if (!inInput && inWorkbench && railItems.length > 0) {
        const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
        if (step === 0) return
        e.preventDefault()
        const at = railItems.findIndex((item) => item.id === page)
        const next =
          at < 0 ? (step > 0 ? 0 : railItems.length - 1) : (at + step + railItems.length) % railItems.length
        replaceRoute(railItems[next].href)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [inWorkbench, page, query, railItems])

  return (
    <div className="app-shell" onClick={onClick}>
      <header className="topbar">
        <div className="topbar-brand">
          <a className="brand-mark" href={href.home}>
            <span className="brand-led" aria-hidden="true" />
            <span>Nataliya</span>
          </a>
          <span className="brand-sub">开关电源闯关</span>
        </div>

        <div className="topbar-search">
          <span className="search-icon" aria-hidden="true">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </span>
          <input
            ref={searchRef}
            type="search"
            className="search-input"
            placeholder="搜索关卡、阶段、测试或公式…"
            aria-label="搜索关卡、流程阶段与测试条目"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) openFirstResult()
            }}
          />
          {query ? (
            <button
              type="button"
              className="search-clear"
              aria-label="清除搜索"
              onClick={() => setQuery('')}
            >
              ESC
            </button>
          ) : (
            <kbd className="search-kbd">/</kbd>
          )}
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="theme-toggle"
            aria-label={theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'}
            title={theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'}
            onClick={toggleTheme}
          >
            <span className="theme-toggle-icon" aria-hidden="true">
              {theme === 'dark' ? (
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
              ) : (
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                </svg>
              )}
            </span>
            <span className="theme-toggle-label">
              {theme === 'dark' ? '浅色' : '深色'}
            </span>
          </button>

          <nav className="segmented" aria-label="主导航">
            {[
              {
                label: '关卡地图',
                to: href.home,
                on: ['home', 'lesson', 'start', 'glossary'].includes(route.view),
              },
              {
                label: '设计流程',
                to: href.workflow,
                on: route.view === 'workflow' || route.view === 'stage',
              },
              { label: '台架工作台', to: href.test(lastTestId), on: route.view === 'test' },
              { label: '测试总览', to: href.tests, on: route.view === 'tests' },
            ].map(({ label, to, on }) => (
              <a
                key={label}
                href={to}
                className={`segmented-btn${on ? ' is-active' : ''}`}
                aria-current={on ? 'page' : undefined}
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      {inWorkbench ? (
        <div className="workbench">
          <DirectoryRail
            label={RAIL_LABELS[own]}
            {...rail}
            groups={groups}
            activeId={page}
            query={q}
          />
          {route.view === 'lesson' ? (
            <LessonPage key={route.lesson.id} lesson={route.lesson} section={section} />
          ) : null}
          {route.view === 'stage' ? <StageSheet key={route.stage.id} stage={route.stage} /> : null}
          {route.view === 'test' ? (
            <ReadingDeck
              key={route.test.id}
              test={route.test}
              hasPrev={testIndex > 0}
              hasNext={testIndex < pagerTests.length - 1}
              onPrev={() => openTest(testIndex - 1)}
              onNext={() => openTest(testIndex + 1)}
            />
          ) : null}
        </div>
      ) : null}

      {route.view === 'tests' ? (
        <OverviewGallery
          categories={CATEGORIES}
          category={category}
          onCategory={setCategory}
          items={shownTests}
          lessonHits={q ? lessonHits : []}
          stageHits={q ? stageHits : []}
          activeId={lastTestId}
        />
      ) : null}

      {!inWorkbench && route.view !== 'tests' && q ? (
        <SearchResults
          query={query}
          order={order}
          lessons={lessonHits}
          stages={stageHits}
          tests={testHits}
        />
      ) : null}
      {route.view === 'home' && !q ? <CourseHome section={route.section} /> : null}
      {route.view === 'start' && !q ? <StartPage /> : null}
      {route.view === 'glossary' && !q ? <GlossaryPage active={route.section} /> : null}
      {route.view === 'workflow' && !q ? <WorkflowHome /> : null}
      {route.view === 'missing' && !q ? (
        <main className="gallery-wrap missing">
          <h1 className="gallery-title" data-page-title tabIndex={-1}>
            没有找到这个页面
          </h1>
          <p className="gallery-desc">链接可能写错了，或者条目已经改名。</p>
          <div className="flow-ctas">
            <a className="btn-outline btn-solid" href={href.home}>
              回到关卡地图
            </a>
            <a className="btn-outline" href={href.workflow}>
              查看设计流程
            </a>
          </div>
        </main>
      ) : null}
    </div>
  )
}
