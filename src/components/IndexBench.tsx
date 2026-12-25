import { useMemo, useState } from 'react'
import { TESTS, type TestCard } from '../data/tests'
import { TestArt } from './testArt'

const ALL = '全部'

export function IndexBench({
  activeId,
  onPick,
}: {
  activeId: string | null
  onPick: (test: TestCard) => void
}) {
  const categories = useMemo(() => {
    const tags = Array.from(new Set(TESTS.map((t) => t.tag)))
    return [ALL, ...tags]
  }, [])

  const [filter, setFilter] = useState(ALL)

  const visible = TESTS.filter(
    (t) => filter === ALL || t.tag === filter,
  )

  return (
    <div className="catalog">
      <div className="catalog-filters" role="toolbar" aria-label="按类别筛选">
        {categories.map((cat) => {
          const on = filter === cat
          return (
            <button
              key={cat}
              type="button"
              className={`filter-pill${on ? ' is-on' : ''}`}
              aria-pressed={on}
              onClick={() => setFilter(cat)}
            >
              {cat}
            </button>
          )
        })}
      </div>

      <div className="catalog-grid" role="list">
        {visible.map((test) => {
          const absoluteIndex = TESTS.findIndex((t) => t.id === test.id)
          const on = test.id === activeId
          return (
            <button
              key={test.id}
              type="button"
              role="listitem"
              className={`catalog-card${on ? ' is-on' : ''}`}
              aria-pressed={on}
              onClick={() => onPick(test)}
            >
              <div className="catalog-card-top">
                <span className="catalog-card-idx">
                  {String((absoluteIndex < 0 ? 0 : absoluteIndex) + 1).padStart(
                    2,
                    '0',
                  )}
                </span>
                <span className="catalog-card-tag">{test.tag}</span>
              </div>
              <div className="catalog-card-art" aria-hidden="true">
                <TestArt test={test} className="catalog-art-svg" />
              </div>
              <h3 className="catalog-card-name">{test.name}</h3>
              <p className="catalog-card-short">{test.short}</p>
              <span className="catalog-card-open">
                {on ? '查看中' : '打开条目'}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
