import { TESTS } from '../data/tests'
import { ScopeScreen } from './ScopeScreen'

export function IntroStage({ onBrowse }: { onBrowse: () => void }) {
  return (
    <header className="stage">
      <div className="stage-copy">
        <p className="stage-kicker">功率 · 安规 · 台架速查</p>
        <h1 className="stage-wordmark">Nataliya</h1>
        <p className="stage-line">实验室台上的结构化测试速查</p>
        <p className="stage-blurb">
          把常用功率与安规测试收成条目：为何测、测什么、用什么、怎么接、看哪些数。
        </p>
        <div className="stage-ctas">
          <button
            type="button"
            className="control control--solid"
            onClick={onBrowse}
          >
            打开测试目录
          </button>
          <a className="control control--ghost" href="#bench">
            {TESTS.length} 项测试
          </a>
        </div>
      </div>

      <div className="stage-visual">
        <ScopeScreen />
      </div>
    </header>
  )
}
