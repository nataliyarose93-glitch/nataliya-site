import { TESTS, type TestCard } from '../data/tests'

export function IndexBench({
  activeId,
  onPick,
}: {
  activeId: string | null
  onPick: (test: TestCard) => void
}) {
  return (
    <div className="bench-rows" role="list">
      {TESTS.map((test, index) => {
        const on = test.id === activeId
        return (
          <button
            key={test.id}
            type="button"
            role="listitem"
            className={`bench-row${on ? ' is-on' : ''}`}
            aria-pressed={on}
            onClick={() => onPick(test)}
          >
            <span className="bench-num">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span className="bench-text">
              <span className="bench-name">{test.name}</span>
              <span className="bench-hint">{test.short}</span>
            </span>
            <span className="bench-chip">{test.tag}</span>
          </button>
        )
      })}
    </div>
  )
}
