import { useEffect, useRef, type ReactNode } from 'react'
import { CALCULATORS } from '../data/calculators'
import { TESTS } from '../data/tests'
import {
  LOOP,
  PHASES,
  STAGES,
  STAGE_BY_ID,
  STAGE_SECTION_LABELS,
  stageNumber,
  type Stage,
  type StageSectionKey,
} from '../data/workflow'
import { href } from '../lib/route'
import { CalcPanel } from './CalcPanel'
import { Checklist } from './Checklist'
import { Formula } from './Formula'
import { ScopeScreen } from './ScopeScreen'
import { SectionNav } from './SectionNav'
import { StageArt } from './stageArt'
import { TestArt } from './testArt'

const TEST_BY_ID = new Map(TESTS.map((t) => [t.id, t]))

function StageRail({ current }: { current: Stage }) {
  const listRef = useRef<HTMLOListElement>(null)

  useEffect(() => {
    const list = listRef.current
    const item = list?.querySelector('[aria-current]')?.closest('li')
    if (list && item) {
      list.scrollTo({
        left: item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2,
        behavior: 'instant',
      })
    }
  }, [current])

  const at = STAGES.indexOf(current)
  return (
    <nav className="rail" aria-label="工作流程阶段">
      <ol ref={listRef} className="rail-list">
        {STAGES.map((s, i) => (
          <li key={s.id} className={i < at ? 'is-past' : undefined}>
            <a href={href.stage(s.id)} aria-current={s === current ? 'page' : undefined}>
              <span className="rail-dot">{stageNumber(s.id)}</span>
              <span className="rail-name">{s.name}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}

function Section({
  id,
  index,
  children,
}: {
  id: StageSectionKey
  index: number
  children: ReactNode
}) {
  return (
    <section id={`section-${id}`} className="sect" aria-labelledby={`heading-${id}`}>
      <h3 id={`heading-${id}`} className="sect-title">
        <span className="sect-idx">{String(index).padStart(2, '0')}</span>
        {STAGE_SECTION_LABELS[id]}
      </h3>
      {children}
    </section>
  )
}

function Overview({ stage }: { stage: Stage }) {
  return (
    <div className="io">
      <div className="io-side">
        <h4>输入</h4>
        <ul>
          {stage.inputs.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      </div>
      <div className="io-goal">
        <h4>目标</h4>
        <p>{stage.goal}</p>
      </div>
      <div className="io-side io-side--out">
        <h4>输出物</h4>
        <ul>
          {stage.outputs.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function Work({ stage }: { stage: Stage }) {
  return (
    <ol className="work">
      {stage.work.map((w, i) => (
        <li key={w.title} className="work-item">
          <span className="work-node" aria-hidden="true">
            {i + 1}
          </span>
          <div className="work-card">
            <div className="work-head">
              <h4>{w.title}</h4>
              <p>{w.lead}</p>
            </div>
            <ul className="work-points">
              {w.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ol>
  )
}

function Rules({ stage }: { stage: Stage }) {
  return (
    <>
      <ul className="rules">
        {stage.rules.map((r) => (
          <li key={r.name} className="rule">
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
    <ul className="faults">
      {stage.mistakes.map((m) => (
        <li key={m.wrong} className="fault">
          <p className="fault-wrong">
            <span>做法</span>
            {m.wrong}
          </p>
          <p className="fault-result">
            <span>后果</span>
            {m.result}
          </p>
          <p className="fault-fix">
            <span>纠正</span>
            {m.fix}
          </p>
        </li>
      ))}
    </ul>
  )
}

function RelatedTests({ stage }: { stage: Stage }) {
  return (
    <ul className="linked">
      {stage.tests.map(({ testId, reason }) => {
        const test = TEST_BY_ID.get(testId)
        return test ? (
          <li key={testId}>
            <a className="linked-card" href={href.test(testId)}>
              <span className="linked-art">
                <TestArt test={test} className="catalog-art-svg" />
              </span>
              <span className="linked-copy">
                <span className="linked-name">{test.name}</span>
                <span className="linked-why">{reason}</span>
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
      <p className="sect-lead">测试不合格时，先按下表判断应该回到哪个阶段修改，再安排回归测试。</p>
      <ul className="loop">
        {LOOP.map((l) => (
          <li key={l.symptom} className="loop-row">
            <div className="loop-symptom">
              <strong>{l.symptom}</strong>
              <a href={href.test(l.testId)}>{TEST_BY_ID.get(l.testId)?.name}</a>
            </div>
            <p className="loop-suspects">{l.suspects}</p>
            <div className="loop-back">
              {l.stages.map((id) => (
                <a key={id} href={href.stage(id)}>
                  <span>{stageNumber(id)}</span>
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

export function StagePage({ stage }: { stage: Stage }) {
  const at = STAGES.indexOf(stage)
  const prev = STAGES[at - 1]
  const next = STAGES[at + 1]
  const phase = PHASES.find((p) => p.id === stage.phase)
  const isValidation = stage.id === 'validation'

  const sections: { key: StageSectionKey; body: ReactNode }[] = [
    { key: 'overview', body: <Overview stage={stage} /> },
    { key: 'work', body: <Work stage={stage} /> },
    { key: 'calc', body: <Rules stage={stage} /> },
    { key: 'checklist', body: <Checklist stageId={stage.id} items={stage.checklist} /> },
    { key: 'mistakes', body: <Mistakes stage={stage} /> },
    { key: 'tests', body: <RelatedTests stage={stage} /> },
    ...(isValidation ? [{ key: 'loop' as const, body: <Loop /> }] : []),
  ]

  return (
    <article className="stagepage">
      <StageRail current={stage} />

      <header className={`stage-hero${isValidation ? ' stage-hero--scope' : ''}`}>
        <div className="stage-hero-copy">
          <p className="deck-domain">{phase?.name}</p>
          <h1 className="stage-hero-title" data-page-title tabIndex={-1}>
            <span>{stageNumber(stage.id)}</span>
            {stage.name}
          </h1>
          <p className="stage-hero-sum">{stage.summary}</p>
          {isValidation ? (
            <a className="control control--ghost" href={href.stage(stage.id, 'tests')}>
              查看 {TESTS.length} 项测试
            </a>
          ) : null}
        </div>
        <div className="stage-hero-art" aria-hidden="true">
          {isValidation ? <ScopeScreen /> : <StageArt id={stage.id} className="deck-art-svg" />}
        </div>
      </header>

      <div className="deck-layout">
        <SectionNav
          items={sections.map(({ key }) => ({
            key,
            label: STAGE_SECTION_LABELS[key],
            href: href.stage(stage.id, key),
          }))}
        />
        <div className="stage-body">
          {sections.map(({ key, body }, i) => (
            <Section key={key} id={key} index={i + 1}>
              {body}
            </Section>
          ))}
        </div>
      </div>

      <nav className="pager" aria-label="前后阶段">
        {prev ? (
          <a className="pager-link" href={href.stage(prev.id)}>
            <span>上一阶段</span>
            <strong>
              {stageNumber(prev.id)} {prev.name}
            </strong>
          </a>
        ) : (
          <a className="pager-link" href={href.workflow}>
            <span>返回</span>
            <strong>工作流程总览</strong>
          </a>
        )}
        {next ? (
          <a className="pager-link pager-link--next" href={href.stage(next.id)}>
            <span>下一阶段</span>
            <strong>
              {stageNumber(next.id)} {next.name}
            </strong>
          </a>
        ) : (
          <a className="pager-link pager-link--next" href={href.workflow}>
            <span>流程结束</span>
            <strong>回到工作流程总览</strong>
          </a>
        )}
      </nav>
    </article>
  )
}
