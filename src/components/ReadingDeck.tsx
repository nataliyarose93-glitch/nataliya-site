import { useId, useState } from 'react'
import { lessonCode, lessonsForTest } from '../data/course'
import { EXAMPLE } from '../data/example'
import { safetyOf } from '../data/safety'
import {
  HIGH_VOLTAGE_NOTICE,
  SECTION_LABELS,
  SECTION_ORDER,
  type TestCard,
} from '../data/tests'
import { TEST_TONES } from '../data/tone'
import { stageCode, stagesForTest } from '../data/workflow'
import { href } from '../lib/route'
import { IconFlow, IconWarn } from './icons'
import { testCode } from './IndexBench'
import { ScopeScreen } from './ScopeScreen'
import { SectionStrip } from './SectionStrip'
import {
  CardShell,
  SECTION_SPAN,
  renderSection,
  splitFlow,
  splitList,
} from './sectionViews'
import { StageArt } from './stageArt'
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

  const code = testCode(test)
  const safety = safetyOf(test.id)
  const equipCount = splitList(test.sections.equipment).length
  const stepCount = splitFlow(test.sections.steps).length
  const metricCount = splitList(test.sections.metrics).length

  const toggleStep = (idx: number) =>
    setCheckedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }))

  const toggleCaution = (idx: number) =>
    setCheckedCautions((prev) => ({ ...prev, [idx]: !prev[idx] }))

  return (
    <main className="sheet" data-tone={TEST_TONES[test.tag]} aria-labelledby={titleId}>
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
              <a className="tag-badge tag-badge--link" href={href.stage('validation')}>
                {stageCode('validation')} 测试验证
              </a>
            </div>
            <h1 id={titleId} className="sheet-title" data-page-title tabIndex={-1}>
              {test.name}
            </h1>
            <p className="sheet-subtitle">{test.short}</p>
            <p className={`safety-banner safety-tag--${safety.level}`}>
              <strong>{safety.label}</strong>
              {safety.note}
            </p>
            {safety.use ? (
              <p className="test-use">
                <strong>用在 {EXAMPLE.name}上</strong>
                {safety.use}
              </p>
            ) : null}
            {lessonsForTest(test.id).length > 0 ? (
              <div className="lesson-stages">
                <span>对应关卡</span>
                {lessonsForTest(test.id).map((lesson) => (
                  <a key={lesson.id} className="tag-badge tag-badge--link" href={href.lesson(lesson.id)}>
                    {lessonCode(lesson)} {lesson.title}
                  </a>
                ))}
              </div>
            ) : null}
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
            <span>{code} · WAVEFORM</span>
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

      <SectionStrip
        items={[
          ...SECTION_ORDER.map((key) => ({
            key,
            label: SECTION_LABELS[key],
            href: href.test(test.id, key),
            warn: key === 'cautions',
          })),
          { key: 'stages', label: '相关阶段', href: href.test(test.id, 'stages') },
        ]}
      />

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

        <div id="section-stages" className="card-anchor span-12">
          <CardShell index={SECTION_ORDER.length + 1} label="相关阶段" icon={<IconFlow />}>
            <ul className="link-grid">
              {stagesForTest(test.id).map(({ stage, reason }) => (
                <li key={stage.id}>
                  <a className="link-card" href={href.stage(stage.id)}>
                    <span className="rail-thumb" aria-hidden="true">
                      <StageArt id={stage.id} className="rail-thumb-svg" />
                    </span>
                    <span>
                      <span className="rail-idx">{stageCode(stage.id)}</span>
                      <strong>{stage.name}</strong>
                      <span className="link-why">{reason}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </CardShell>
        </div>
      </div>
    </main>
  )
}
