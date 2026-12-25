import { useId } from 'react'
import {
  SECTION_LABELS,
  SECTION_ORDER,
  type TestCard,
} from '../data/tests'
import { renderSection } from './sectionViews'
import { TestArt } from './testArt'

export function ReadingDeck({
  test,
  onDismiss,
}: {
  test: TestCard
  onDismiss: () => void
}) {
  const titleId = useId()
  const navId = useId()

  return (
    <section className="deck" aria-labelledby={titleId}>
      <div className="deck-hero">
        <div className="deck-hero-copy">
          <p className="deck-domain">{test.tag}</p>
          <h2 id={titleId} className="deck-heading">
            {test.name}
          </h2>
          <p className="deck-summary">{test.short}</p>
          <button
            type="button"
            className="control control--ghost"
            onClick={onDismiss}
          >
            关闭条目
          </button>
        </div>
        <div className="deck-hero-art" aria-hidden="true">
          <TestArt test={test} className="deck-art-svg" />
        </div>
      </div>

      <div className="deck-layout">
        <nav className="deck-nav" aria-labelledby={navId}>
          <p id={navId} className="deck-nav-title">
            章节
          </p>
          <ol className="deck-nav-list">
            {SECTION_ORDER.map((key, i) => (
              <li key={key}>
                <a
                  className={`deck-nav-link${key === 'cautions' ? ' is-caution' : ''}`}
                  href={`#section-${key}`}
                >
                  <span className="deck-nav-idx">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span>{SECTION_LABELS[key]}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="deck-blocks">
          {SECTION_ORDER.map((key, i) => (
            <div key={key} id={`section-${key}`} className="deck-anchor">
              {renderSection(key, i, test)}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
