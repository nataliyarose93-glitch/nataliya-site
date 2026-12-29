import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ALL_CATEGORY,
  DirectoryRail,
  OverviewGallery,
} from './components/IndexBench'
import { ReadingDeck } from './components/ReadingDeck'
import { TESTS, type TestCard } from './data/tests'
import './styles/lab.css'

type ViewMode = 'workbench' | 'gallery'
type ThemeMode = 'dark' | 'light'

const THEME_STORAGE_KEY = 'nataliya-theme'

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark'
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // ignore storage errors
  }
  return 'dark'
}

function matchesQuery(test: TestCard, q: string): boolean {
  if (!q) return true
  const haystack = [
    test.name,
    test.short,
    test.tag,
    test.sections.purpose,
    test.sections.targets,
    test.sections.equipment,
    test.sections.metrics,
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(q)
}

export default function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('workbench')
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme)
  const [category, setCategory] = useState<string>(ALL_CATEGORY)
  const [query, setQuery] = useState<string>('')
  const [activeId, setActiveId] = useState<string>(TESTS[0].id)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // ignore storage errors
    }
  }, [theme])

  const categories = useMemo(() => {
    const counts = new Map<string, number>()
    for (const t of TESTS) {
      counts.set(t.tag, (counts.get(t.tag) ?? 0) + 1)
    }
    return [
      { name: ALL_CATEGORY, count: TESTS.length },
      ...Array.from(counts.entries()).map(([name, count]) => ({ name, count })),
    ]
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return TESTS.filter(
      (t) =>
        (category === ALL_CATEGORY || t.tag === category) &&
        matchesQuery(t, q),
    )
  }, [category, query])

  const activeTest = useMemo(() => {
    return (
      filtered.find((t) => t.id === activeId) ??
      filtered[0] ??
      TESTS.find((t) => t.id === activeId) ??
      TESTS[0]
    )
  }, [filtered, activeId])

  const activeIndex = filtered.findIndex((t) => t.id === activeTest.id)

  const pickTest = (test: TestCard, openWorkbench = false) => {
    setActiveId(test.id)
    if (openWorkbench) {
      setViewMode('workbench')
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const inInput =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA'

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

      if (e.key === 'Escape' && inInput) {
        if (query) {
          setQuery('')
        } else {
          searchRef.current?.blur()
        }
        return
      }

      if (!inInput && viewMode === 'workbench' && filtered.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault()
          const next = filtered[(activeIndex + 1) % filtered.length]
          if (next) setActiveId(next.id)
        } else if (e.key === 'ArrowUp') {
          e.preventDefault()
          const prev =
            filtered[(activeIndex - 1 + filtered.length) % filtered.length]
          if (prev) setActiveId(prev.id)
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeIndex, filtered, query, viewMode])

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <button
            type="button"
            className="brand-mark"
            onClick={() => setViewMode('workbench')}
          >
            <span className="brand-led" aria-hidden="true" />
            <span>Nataliya</span>
          </button>
          <span className="brand-sub">功率与安规测试速查</span>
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
            placeholder="搜索测试名、器件、设备或指标…"
            aria-label="搜索测试条目"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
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
            title={theme === 'dark' ? '切换到浅色实验室主题' : '切换到深色调度台主题'}
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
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

          <div className="segmented" role="tablist" aria-label="视图切换">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'workbench'}
              className={`segmented-btn${viewMode === 'workbench' ? ' is-active' : ''}`}
              onClick={() => setViewMode('workbench')}
            >
              台架工作台
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'gallery'}
              className={`segmented-btn${viewMode === 'gallery' ? ' is-active' : ''}`}
              onClick={() => setViewMode('gallery')}
            >
              测试总览
            </button>
          </div>
        </div>
      </header>

      {viewMode === 'workbench' ? (
        <div className="workbench">
          <DirectoryRail
            categories={categories}
            category={category}
            onCategory={setCategory}
            items={filtered}
            activeId={activeTest.id}
            onPick={(test) => pickTest(test, false)}
          />
          <ReadingDeck
            key={activeTest.id}
            test={activeTest}
            hasPrev={activeIndex > 0}
            hasNext={activeIndex >= 0 && activeIndex < filtered.length - 1}
            onPrev={() => {
              if (activeIndex > 0) pickTest(filtered[activeIndex - 1])
            }}
            onNext={() => {
              if (activeIndex >= 0 && activeIndex < filtered.length - 1) {
                pickTest(filtered[activeIndex + 1])
              }
            }}
          />
        </div>
      ) : (
        <OverviewGallery
          categories={categories}
          category={category}
          onCategory={setCategory}
          items={filtered}
          activeId={activeTest.id}
          onPick={(test) => pickTest(test, true)}
        />
      )}
    </div>
  )
}
