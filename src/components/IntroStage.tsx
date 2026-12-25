import { TESTS } from '../data/tests'

export function IntroStage({ onBrowse }: { onBrowse: () => void }) {
  return (
    <header className="stage">
      <div className="stage-plane" aria-hidden="true">
        <div className="stage-plane-fill" />
        <svg
          className="stage-scope"
          viewBox="0 0 960 72"
          preserveAspectRatio="none"
        >
          <path d="M0 40 L48 40 L72 18 L96 54 L120 28 L144 48 L168 40 L960 40" />
          <path d="M0 48 L60 48 L90 32 L130 58 L170 36 L210 52 L250 48 L960 48" />
        </svg>
      </div>

      <h1 className="stage-wordmark">Nataliya</h1>
      <p className="stage-line">实验室台上的结构化测试速查</p>
      <p className="stage-blurb">
        把常用功率与安规测试收成条目：为何测、测什么、用什么、怎么接、看哪些数。
      </p>
      <div className="stage-ctas">
        <button type="button" className="control control--solid" onClick={onBrowse}>
          打开测试索引
        </button>
        <a className="control control--line" href="#bench">
          收录 {TESTS.length} 项
        </a>
      </div>
    </header>
  )
}
