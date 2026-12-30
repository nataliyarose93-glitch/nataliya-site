import { useId, useState } from 'react'
import {
  HIGH_VOLTAGE_NOTICE,
  SECTION_LABELS,
  SECTION_ORDER,
  TESTS,
  type TestCard,
} from '../data/tests'
import { IconWarn } from './icons'
import { ScopeScreen } from './ScopeScreen'
import {
  SECTION_SPAN,
  renderSection,
  splitFlow,
  splitList,
} from './sectionViews'
import { TestArt } from './testArt'

export function ReadingDeck({
  test,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
}: {
  test: TestCard
  hasPrev: boolean
  hasNext: boolean
  onPrev: () => void
  onNext: () => void
}) {
  const titleId = useId()
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({})
  const [checkedCautions, setCheckedCautions] = useState<
    Record<number, boolean>
  >({})

  const absoluteIndex = TESTS.findIndex((t) => t.id === test.id)
  const code = `LAB-${String((absoluteIndex < 0 ? 0 : absoluteIndex) + 1).padStart(2, '0')}`
  const equipCount = splitList(test.sections.equipment).length
  const stepCount = splitFlow(test.sections.steps).length
  const metricCount = splitList(test.sections.metrics).length

  const toggleStep = (idx: number) =>
    setCheckedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }))

  const toggleCaution = (idx: number) =>
    setCheckedCautions((prev) => ({ ...prev, [idx]: !prev[idx] }))

  return (
    <main className="sheet" aria-labelledby={titleId}>
      <aside className="hv-notice" aria-label={HIGH_VOLTAGE_NOTICE.title}>
        <p className="hv-notice-title">
          <IconWarn />
          {HIGH_VOLTAGE_NOTICE.title}
        </p>
        <ul className="hv-notice-points">
          {HIGH_VOLTAGE_NOTICE.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </aside>

      <header className="sheet-hero">
        <div className="sheet-hero-main">
          <div>
            <div className="sheet-eyebrow">
              <span className="code-badge">{code}</span>
              <span className="tag-badge">{test.tag}</span>
            </div>
            <h1 id={titleId} className="sheet-title">
              {test.name}
            </h1>
            <p className="sheet-subtitle">{test.short}</p>
          </div>

          <div className="sheet-hero-bar">
            <div className="sheet-stats">
              <span>
                设备 <strong>{equipCount}</strong>
              </span>
              <span>
                步骤 <strong>{stepCount}</strong>
              </span>
              <span>
                指标 <strong>{metricCount}</strong>
              </span>
            </div>

            <div className="sheet-pager">
              <button
                type="button"
                className="btn-outline"
                disabled={!hasPrev}
                onClick={onPrev}
              >
                ← 上一项
              </button>
              <button
                type="button"
                className="btn-outline"
                disabled={!hasNext}
                onClick={onNext}
              >
                下一项 →
              </button>
            </div>
          </div>
        </div>

        <div className="oled-monitor" aria-hidden="true">
          <div className="oled-header">
            <span>{code} · WAVEFORM / TOPOLOGY</span>
            <span className="oled-status">READY</span>
          </div>
          <div className="oled-body">
            {test.id === 'double-pulse' ? (
              <ScopeScreen />
            ) : (
              <TestArt test={test} className="oled-art-svg" />
            )}
          </div>
        </div>
      </header>

      <nav className="section-strip" aria-label="快速跳转章节">
        {SECTION_ORDER.map((key, i) => (
          <a
            key={key}
            href={`#section-${key}`}
            className={`strip-link${key === 'cautions' ? ' is-warn' : ''}`}
          >
            <span className="strip-idx">
              {String(i + 1).padStart(2, '0')}
            </span>
            <span>{SECTION_LABELS[key]}</span>
          </a>
        ))}
      </nav>

      <div className="sheet-grid">
        {SECTION_ORDER.map((key, i) => (
          <div
            key={key}
            id={`section-${key}`}
            className={`card-anchor ${SECTION_SPAN[key]}`}
          >
            {renderSection(key, i, test, {
              checkedSteps,
              onToggleStep: toggleStep,
              onResetSteps: () => setCheckedSteps({}),
              checkedCautions,
              onToggleCaution: toggleCaution,
            })}
          </div>
        ))}
      </div>
    </main>
  )
}
