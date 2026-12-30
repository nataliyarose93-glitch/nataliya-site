import { TESTS } from '../data/tests'
import { TEST_TONES } from '../data/tone'
import { PHASES, STAGES, stageCode } from '../data/workflow'
import { href } from '../lib/route'
import { FlowAnalyzer } from './FlowAnalyzer'
import { StageCard, testCode } from './IndexBench'
import { TestArt } from './testArt'

/** Workflow overview: the power-supply design workflow as the storyline, with the test bench as its seventh stage. */
export function WorkflowHome() {
  return (
    <main className="gallery-wrap flow-home">
      <header className="sheet-hero flow-hero">
        <div className="flow-hero-copy">
          <p className="gallery-kicker">开关电源设计流程</p>
          <h1 className="flow-title" data-page-title tabIndex={-1}>
            一台开关电源，
            <br />
            从规格到量产
          </h1>
          <p className="sheet-subtitle">
            选拓扑、算功率级、设计变压器和环路、布局、调试、测试：每个阶段要做什么、算什么、检查什么、容易错在哪里。
          </p>
          <div className="flow-ctas">
            <a className="btn-outline btn-solid" href={href.stage(STAGES[0].id)}>
              从第一阶段开始 →
            </a>
            <a className="btn-outline" href={href.tests}>
              查 {TESTS.length} 项测试
            </a>
          </div>
        </div>
        <FlowAnalyzer />
      </header>

      <section id="section-workflow" className="card-anchor flow-board" aria-labelledby="flow-title">
        <h2 id="flow-title" className="result-title">
          设计流程 <span>{STAGES.length} 个阶段</span>
        </h2>
        {PHASES.map((phase, p) => {
          const stages = STAGES.filter((s) => s.phase === phase.id)
          return (
            <section key={phase.id} className="phase" data-tone={phase.tone} aria-label={phase.name}>
              <header className="phase-head">
                <span className="phase-idx">P{p + 1}</span>
                <strong>{phase.name}</strong>
                <span className="phase-note">{phase.note}</span>
              </header>
              <div className={`phase-grid phase-grid--${stages.length}`}>
                {stages.map((stage) => (
                  <StageCard key={stage.id} stage={stage} />
                ))}
              </div>
              <div className="gate">
                <p className="gate-name">
                  <span aria-hidden="true">G{p + 1}</span>
                  {phase.gate.name}
                </p>
                <ul className="gate-list">
                  {phase.gate.criteria.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            </section>
          )
        })}
      </section>

      <section className="flow-tests" aria-labelledby="flow-tests-title">
        <header className="flow-tests-head">
          <div>
            <p className="gallery-kicker">{stageCode('validation')} · 测试验证</p>
            <h2 id="flow-tests-title">{TESTS.length} 项台架测试</h2>
          </div>
          <a className="btn-outline" href={href.tests}>
            测试总览 →
          </a>
        </header>
        <div className="flow-tests-grid">
          {TESTS.map((test) => (
            <a key={test.id} className="rail-item mini-test" data-tone={TEST_TONES[test.tag]} href={href.test(test.id)}>
              <div className="rail-thumb" aria-hidden="true">
                <TestArt test={test} className="rail-thumb-svg" />
              </div>
              <div className="rail-meta">
                <span className="rail-idx">{testCode(test)}</span>
                <p className="rail-name">{test.name}</p>
              </div>
            </a>
          ))}
        </div>
      </section>
    </main>
  )
}
