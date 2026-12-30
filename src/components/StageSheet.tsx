import { useId, useState, type ReactNode } from 'react'
import { CALCULATORS } from '../data/calculators'
import { lessonCode, lessonsForStage } from '../data/course'
import { HAZARDS } from '../data/safety'
import { TESTS } from '../data/tests'
import {
  LOOP,
  PHASE_BY_ID,
  STAGES,
  STAGE_BY_ID,
  STAGE_SECTION_LABELS,
  stageCode,
  stageNumber,
  type Stage,
  type StageSectionKey,
} from '../data/workflow'
import { loadTicks, saveTicks } from '../lib/checklist'
import { href } from '../lib/route'
import { CalcPanel } from './CalcPanel'
import { Formula } from './Formula'
import { IconCross, IconFlow, IconGear, IconList, IconMeter, IconProbe } from './icons'
import { testCode } from './IndexBench'
import { SectionStrip } from './SectionStrip'
import { CardShell } from './sectionViews'
import { StageArt } from './stageArt'
import { TestArt } from './testArt'

const TEST_BY_ID = new Map(TESTS.map((t) => [t.id, t]))

function Overview({ stage }: { stage: Stage }) {
  const side = (title: string, items: string[], out = false) => (
    <div className={`io-side${out ? ' io-side--out' : ''}`}>
      <h4>{title}</h4>
      <ul>
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  )
  return (
    <div className="io">
      {side('输入', stage.inputs)}
      <div className="io-goal">
        <h4>目标</h4>
        <p>{stage.goal}</p>
      </div>
      {side('输出物', stage.outputs, true)}
    </div>
  )
}

function Work({ stage }: { stage: Stage }) {
  return (
    <ol className="work">
      {stage.work.map((w, i) => (
        <li key={w.title} className="work-item">
          <div className="work-head">
            <span className="work-node" aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <h4>{w.title}</h4>
              <p>{w.lead}</p>
            </div>
          </div>
          <ul className="work-points">
            {w.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  )
}

function Rules({ stage }: { stage: Stage }) {
  return (
    <>
      <ul className="formula-rack">
        {stage.rules.map((r) => (
          <li key={r.name} className="formula-tile">
            <h4>{r.name}</h4>
            <Formula source={r.formula} />
            <p>
              <span>适用条件</span>
              {r.condition}
            </p>
          </li>
        ))}
      </ul>
      <CalcPanel calc={CALCULATORS[stage.id]} />
    </>
  )
}

function Mistakes({ stage }: { stage: Stage }) {
  return (
    <ul className="mistake-list">
      {stage.mistakes.map((m) => (
        <li key={m.wrong} className="fault">
          <p className="fault-wrong">
            <span className="mistake-icon" aria-hidden="true">
              <IconCross />
            </span>
            {m.wrong}
          </p>
          <dl>
            <dt>后果</dt>
            <dd>{m.result}</dd>
            <dt className="is-fix">纠正</dt>
            <dd>{m.fix}</dd>
          </dl>
        </li>
      ))}
    </ul>
  )
}

function RelatedTests({ stage }: { stage: Stage }) {
  return (
    <ul className="link-grid">
      {stage.tests.map(({ testId, reason }) => {
        const test = TEST_BY_ID.get(testId)
        return test ? (
          <li key={testId}>
            <a className="link-card" href={href.test(testId)}>
              <span className="rail-thumb" aria-hidden="true">
                <TestArt test={test} className="rail-thumb-svg" />
              </span>
              <span>
                <span className="rail-idx">{testCode(test)}</span>
                <strong>{test.name}</strong>
                <span className="link-why">{reason}</span>
              </span>
            </a>
          </li>
        ) : null
      })}
    </ul>
  )
}

function Loop() {
  return (
    <>
      <p className="loop-lead">测试不合格时，先按下表判断应该回到哪个阶段修改，再安排回归测试。</p>
      <ul className="loop">
        {LOOP.map((l) => (
          <li key={l.symptom} className="loop-row">
            <div>
              <strong>{l.symptom}</strong>
              <a className="text-link" href={href.test(l.testId)}>
                {TEST_BY_ID.get(l.testId)?.name}
              </a>
            </div>
            <p>{l.suspects}</p>
            <div className="loop-back">
              {l.stages.map((id) => (
                <a key={id} className="btn-outline" href={href.stage(id)}>
                  <span className="rail-idx">{stageNumber(id)}</span>
                  {STAGE_BY_ID.get(id)?.name}
                </a>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

/** A workflow stage, laid out as the same datasheet a test uses. */
export function StageSheet({ stage }: { stage: Stage }) {
  const titleId = useId()
  const [ticks, setTicks] = useState(() => loadTicks(stage.id, stage.checklist))
  const at = STAGES.indexOf(stage)
  const prev = STAGES[at - 1]
  const next = STAGES[at + 1]

  const update = (nextTicks: Set<string>) => {
    setTicks(nextTicks)
    saveTicks(stage.id, nextTicks)
  }
  const toggle = (item: string) => {
    const copy = new Set(ticks)
    if (!copy.delete(item)) copy.add(item)
    update(copy)
  }

  const sections: {
    key: StageSectionKey
    icon: ReactNode
    body: ReactNode
    span?: string
    tone?: 'oled'
    extra?: ReactNode
  }[] = [
    { key: 'overview', icon: <IconList />, body: <Overview stage={stage} /> },
    { key: 'work', icon: <IconGear />, body: <Work stage={stage} /> },
    { key: 'calc', icon: <IconMeter />, tone: 'oled', body: <Rules stage={stage} /> },
    {
      key: 'checklist',
      icon: <IconFlow />,
      span: 'span-6',
      extra: (
        <div className="check-progress">
          <span aria-live="polite">
            {ticks.size} / {stage.checklist.length} 确认
          </span>
          {ticks.size > 0 ? (
            <button type="button" className="check-reset" onClick={() => update(new Set())}>
              重置
            </button>
          ) : null}
        </div>
      ),
      body: (
        <>
          <ul className="stage-checks">
            {stage.checklist.map((item) => {
              const done = ticks.has(item)
              return (
                <li key={item}>
                  <button
                    type="button"
                    className={`step-btn${done ? ' is-done' : ''}`}
                    aria-pressed={done}
                    onClick={() => toggle(item)}
                  >
                    <span className="step-check" aria-hidden="true">
                      {done ? '✓' : ''}
                    </span>
                    <span className="step-text">{item}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="fine-print">勾选记录只保存在本机浏览器中。</p>
        </>
      ),
    },
    { key: 'mistakes', icon: <IconCross />, span: 'span-6', body: <Mistakes stage={stage} /> },
    { key: 'tests', icon: <IconProbe />, body: <RelatedTests stage={stage} /> },
    ...(stage.id === 'validation'
      ? [{ key: 'loop' as const, icon: <IconFlow />, body: <Loop /> }]
      : []),
  ]

  return (
    <main className="sheet" data-tone={PHASE_BY_ID.get(stage.phase)?.tone} aria-labelledby={titleId}>
      <header className="sheet-hero">
        <div className="sheet-hero-main">
          <div>
            <div className="sheet-eyebrow">
              <span className="code-badge">{stageCode(stage.id)}</span>
              <span className="tag-badge">{PHASE_BY_ID.get(stage.phase)?.name}</span>
            </div>
            <h1 id={titleId} className="sheet-title" data-page-title tabIndex={-1}>
              {stage.name}
            </h1>
            <p className="sheet-subtitle">{stage.summary}</p>
            {lessonsForStage(stage.id).some((lesson) => lesson.hazard === 'bench') ? (
              <p className="safety-banner safety-tag--never-alone">
                <strong>{HAZARDS.bench.label}</strong>
                {HAZARDS.bench.note}
              </p>
            ) : null}
            <div className="lesson-stages">
              <span>对应关卡</span>
              {lessonsForStage(stage.id).map((lesson) => (
                <a key={lesson.id} className="tag-badge tag-badge--link" href={href.lesson(lesson.id)}>
                  {lessonCode(lesson)} {lesson.title}
                </a>
              ))}
            </div>
          </div>

          <ol className="stage-track" aria-label={`第 ${at + 1} 阶段，共 ${STAGES.length} 阶段`}>
            {STAGES.map((s, i) => (
              <li key={s.id} className={i < at ? 'is-past' : i === at ? 'is-now' : undefined}>
                <a href={href.stage(s.id)} title={s.name} aria-label={s.name}>
                  {i + 1}
                </a>
              </li>
            ))}
          </ol>

          <div className="sheet-hero-bar">
            <div className="sheet-stats">
              <span>
                工作 <strong>{stage.work.length}</strong>
              </span>
              <span>
                公式 <strong>{stage.rules.length}</strong>
              </span>
              <span>
                检查 <strong>{stage.checklist.length}</strong>
              </span>
            </div>
            <div className="sheet-pager">
              <a className="btn-outline" href={prev ? href.stage(prev.id) : href.workflow}>
                ← {prev ? prev.name : '流程总览'}
              </a>
              <a className="btn-outline" href={next ? href.stage(next.id) : href.workflow}>
                {next ? next.name : '流程总览'} →
              </a>
            </div>
          </div>
        </div>

        <div className="oled-monitor" aria-hidden="true">
          <div className="oled-header">
            <span>{stageCode(stage.id)} · 过程示意</span>
            <span className="oled-status">READY</span>
          </div>
          <div className="oled-body">
            <StageArt id={stage.id} className="oled-art-svg stage-art-svg" />
          </div>
        </div>
      </header>

      <SectionStrip
        items={sections.map(({ key }) => ({
          key,
          label: STAGE_SECTION_LABELS[key],
          href: href.stage(stage.id, key),
        }))}
      />

      <div className="sheet-grid">
        {sections.map(({ key, icon, body, span = 'span-12', tone, extra }, i) => (
          <div key={key} id={`section-${key}`} className={`card-anchor ${span}`}>
            <CardShell
              index={i + 1}
              label={STAGE_SECTION_LABELS[key]}
              icon={icon}
              tone={tone}
              extra={extra}
            >
              {body}
            </CardShell>
          </div>
        ))}
      </div>
    </main>
  )
}
