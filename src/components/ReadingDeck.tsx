import { useId } from 'react'
import {
  SECTION_LABELS,
  SECTION_ORDER,
  type TestCard,
} from '../data/tests'

export function ReadingDeck({
  test,
  onDismiss,
}: {
  test: TestCard
  onDismiss: () => void
}) {
  const titleId = useId()

  return (
    <section className="deck" aria-labelledby={titleId}>
      <div className="deck-bar">
        <div>
          <p className="deck-domain">{test.tag}</p>
          <h2 id={titleId} className="deck-heading">
            {test.name}
          </h2>
        </div>
        <button type="button" className="control control--line" onClick={onDismiss}>
          关闭条目
        </button>
      </div>

      <ol className="deck-chapters">
        {SECTION_ORDER.map((key, i) => (
          <li key={key}>
            <details className="deck-chapter" open={i < 2}>
              <summary>
                <span className="deck-chapter-idx">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="deck-chapter-name">{SECTION_LABELS[key]}</span>
                <span className="deck-chapter-toggle" aria-hidden="true">
                  ⌟
                </span>
              </summary>
              <p>{test.sections[key]}</p>
            </details>
          </li>
        ))}
      </ol>
    </section>
  )
}
