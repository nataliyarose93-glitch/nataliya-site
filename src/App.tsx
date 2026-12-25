import { useEffect, useId, useRef, useState } from 'react'
import {
  SECTION_LABELS,
  SECTION_ORDER,
  TESTS,
  type TestCard,
} from './data/tests'
import './App.css'

function Hero({ onExplore }: { onExplore: () => void }) {
  return (
    <header className="hero">
      <div className="hero-top">
        <div className="hero-mark">Nataliya</div>
        <div className="hero-locale">硬件测试知识 · MVP</div>
      </div>

      <div className="hero-stage">
        <h1 className="hero-brand">
          <span>Nataliya</span>
        </h1>
        <p className="hero-headline">功率电子测试知识卡片</p>
        <p className="hero-lead">
          从双脉冲到绝缘耐压——十条常用测试路径，梳理目的、设备、接线与关键指标。
        </p>
        <div className="hero-cta">
          <button type="button" className="btn btn-primary" onClick={onExplore}>
            浏览测试类型
          </button>
          <a className="btn btn-ghost" href="#catalog">
            共 {TESTS.length} 项
          </a>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <div className="hero-visual-panel">
            <svg className="wave" viewBox="0 0 200 48" preserveAspectRatio="none">
              <path d="M0 24 L18 24 L28 8 L38 40 L48 14 L58 34 L68 24 L200 24" />
            </svg>
          </div>
        </div>
      </div>
    </header>
  )
}

function TestGrid({
  selectedId,
  onSelect,
}: {
  selectedId: string | null
  onSelect: (test: TestCard) => void
}) {
  return (
    <div className="test-grid" role="list">
      {TESTS.map((test, index) => {
        const active = test.id === selectedId
        return (
          <button
            key={test.id}
            type="button"
            role="listitem"
            className={`test-card${active ? ' is-active' : ''}`}
            aria-pressed={active}
            onClick={() => onSelect(test)}
          >
            <span className="test-card-index">
              {String(index + 1).padStart(2, '0')}
            </span>
            <h3 className="test-card-name">{test.name}</h3>
            <p className="test-card-short">{test.short}</p>
            <span className="test-card-tag">{test.tag}</span>
          </button>
        )
      })}
    </div>
  )
}

function KnowledgeDetail({
  test,
  onClose,
}: {
  test: TestCard
  onClose: () => void
}) {
  const headingId = useId()

  return (
    <section className="detail" aria-labelledby={headingId}>
      <div className="detail-header">
        <div>
          <p className="detail-tag">{test.tag}</p>
          <h2 id={headingId} className="detail-title">
            {test.name}
          </h2>
        </div>
        <button type="button" className="detail-close" onClick={onClose}>
          收起卡片
        </button>
      </div>

      <div className="section-list">
        {SECTION_ORDER.map((key, i) => (
          <details key={key} className="knowledge-section" open={i < 2}>
            <summary>{SECTION_LABELS[key]}</summary>
            <p>{test.sections[key]}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

export default function App() {
  const [selected, setSelected] = useState<TestCard | null>(null)
  const catalogRef = useRef<HTMLElement>(null)
  const detailRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (selected && detailRef.current) {
      detailRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [selected])

  const explore = () => {
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="app">
      <div className="app-bg" aria-hidden="true" />
      <div className="shell">
        <Hero onExplore={explore} />

        <section
          id="catalog"
          className="catalog"
          ref={catalogRef}
          aria-labelledby="catalog-title"
        >
          <p className="section-kicker">Test catalog</p>
          <h2 id="catalog-title" className="section-title">
            选择测试类型
          </h2>
          <p className="section-desc">
            点击进入知识卡片。每张卡片包含测试目的、适用对象、设备与选型、接线、步骤、指标、注意事项与常见错误。
          </p>

          <TestGrid
            selectedId={selected?.id ?? null}
            onSelect={setSelected}
          />

          <div ref={detailRef}>
            {selected ? (
              <KnowledgeDetail
                test={selected}
                onClose={() => setSelected(null)}
              />
            ) : null}
          </div>
        </section>

        <footer className="footer">
          <div>
            <strong>NATALIYA</strong> · nataliya.lol
          </div>
          <div>匿名品牌 · 硬件测试知识 MVP</div>
        </footer>
      </div>
    </div>
  )
}
