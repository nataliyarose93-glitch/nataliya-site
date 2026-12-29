import { SECTION_LABELS, SECTION_ORDER, type TestCard } from '../data/tests'
import { stageNumber, stagesForTest } from '../data/workflow'
import { href } from '../lib/route'
import { SectionNav } from './SectionNav'
import { renderSection } from './sectionViews'
import { TestArt } from './testArt'

export function ReadingDeck({ test }: { test: TestCard }) {
  return (
    <article className="deck">
      <nav className="crumbs" aria-label="当前位置">
        <a href={href.workflow}>工作流程</a>
        <a href={href.stage('validation')}>{stageNumber('validation')} 测试验证</a>
        <span aria-current="page">{test.name}</span>
      </nav>

      <header className="deck-hero">
        <div className="deck-hero-copy">
          <p className="deck-domain">{test.tag}</p>
          <h1 className="deck-heading" data-page-title tabIndex={-1}>
            {test.name}
          </h1>
          <p className="deck-summary">{test.short}</p>
          <a className="control control--ghost" href={href.tests}>
            返回测试目录
          </a>
        </div>
        <div className="deck-hero-art" aria-hidden="true">
          <TestArt test={test} className="deck-art-svg" />
        </div>
      </header>

      <div className="deck-layout">
        <SectionNav
          items={[
            ...SECTION_ORDER.map((key) => ({
              key,
              label: SECTION_LABELS[key],
              href: href.test(test.id, key),
              caution: key === 'cautions',
            })),
            { key: 'stages', label: '相关阶段', href: href.test(test.id, 'stages') },
          ]}
        />

        <div className="deck-blocks">
          {SECTION_ORDER.map((key, i) => (
            <div key={key} id={`section-${key}`} className="deck-anchor">
              {renderSection(key, i, test)}
            </div>
          ))}

          <section
            id="section-stages"
            className="deck-anchor upstream"
            aria-labelledby="heading-stages"
          >
            <h3 id="heading-stages" className="upstream-title">
              这项测试和哪些设计阶段有关
            </h3>
            <ul className="upstream-list">
              {stagesForTest(test.id).map(({ stage, reason }) => (
                <li key={stage.id}>
                  <a className="upstream-link" href={href.stage(stage.id)}>
                    <span className="upstream-name">
                      <span>{stageNumber(stage.id)}</span>
                      {stage.name}
                    </span>
                    <span className="upstream-why">{reason}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </article>
  )
}
