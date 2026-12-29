import { TESTS } from '../data/tests'
import { PHASES, STAGES, stageNumber } from '../data/workflow'
import { href } from '../lib/route'
import { StageArt } from './stageArt'

/** Home storyline: three phases of stage cards, each closed by a review gate. */
export function WorkflowBoard() {
  return (
    <div className="flowboard">
      {PHASES.map((phase, p) => {
        const stages = STAGES.filter((s) => s.phase === phase.id)
        return (
          <section key={phase.id} className="phase" aria-labelledby={`phase-${phase.id}`}>
            <header className="phase-head">
              <h3 id={`phase-${phase.id}`} className="phase-name">
                {phase.name}
              </h3>
              <p className="phase-note">{phase.note}</p>
            </header>

            <ol className={`phase-stages phase-stages--${stages.length}`}>
              {stages.map((stage) => (
                <li key={stage.id}>
                  <a className="stage-card" href={href.stage(stage.id)}>
                    <span className="stage-card-screen">
                      <StageArt id={stage.id} className="stage-card-art" />
                    </span>
                    <span className="stage-card-body">
                      <span className="stage-card-title">
                        <span className="stage-card-idx">{stageNumber(stage.id)}</span>
                        {stage.name}
                        {stage.id === 'validation' ? (
                          <span className="stage-card-badge">{TESTS.length} 项测试</span>
                        ) : null}
                      </span>
                      <span className="stage-card-sum">{stage.summary}</span>
                      <span className="stage-card-outs">
                        {stage.outputs.slice(0, 3).map((o) => (
                          <span key={o}>{o.replace(/（.+）/, '')}</span>
                        ))}
                      </span>
                    </span>
                  </a>
                </li>
              ))}
            </ol>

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
    </div>
  )
}
