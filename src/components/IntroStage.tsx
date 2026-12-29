import { TESTS } from '../data/tests'
import { STAGES } from '../data/workflow'
import { href } from '../lib/route'
import { FlowAnalyzer } from './FlowAnalyzer'

export function IntroStage() {
  return (
    <section className="stage" aria-labelledby="site-title">
      <div className="stage-copy">
        <p className="stage-kicker">电力电子硬件工程师手册</p>
        <h1 id="site-title" className="stage-wordmark" data-page-title tabIndex={-1}>
          Nataliya
        </h1>
        <p className="stage-line">一块功率板，从需求到量产</p>
        <p className="stage-blurb">
          电路设计、器件选型、原理图绘制、布局、调试、测试：每个阶段要做什么、算什么、检查什么、容易错在哪里。
        </p>
        <div className="stage-ctas">
          <a className="control control--solid" href={href.stage(STAGES[0].id)}>
            从第一阶段开始
          </a>
          <a className="control control--ghost" href={href.tests}>
            查 {TESTS.length} 项测试
          </a>
        </div>
      </div>

      <div className="stage-visual">
        <FlowAnalyzer />
      </div>
    </section>
  )
}
