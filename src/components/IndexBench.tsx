import { TESTS } from '../data/tests'
import { href } from '../lib/route'
import { TestArt } from './testArt'

export const ALL = '全部'
const CATEGORIES = [ALL, ...new Set(TESTS.map((t) => t.tag))]

export function IndexBench({
  filter,
  onFilter,
}: {
  filter: string
  onFilter: (category: string) => void
}) {
  return (
    <div className="catalog">
      <div className="catalog-filters" role="toolbar" aria-label="按类别筛选">
        {CATEGORIES.map((cat) => {
          const on = filter === cat
          return (
            <button
              key={cat}
              type="button"
              className={`filter-pill${on ? ' is-on' : ''}`}
              aria-pressed={on}
              onClick={() => onFilter(cat)}
            >
              {cat}
            </button>
          )
        })}
      </div>

      <ul className="catalog-grid">
        {TESTS.map((test, i) =>
          filter === ALL || test.tag === filter ? (
            <li key={test.id}>
              <a className="catalog-card" href={href.test(test.id)}>
                <div className="catalog-card-top">
                  <span className="catalog-card-idx">{String(i + 1).padStart(2, '0')}</span>
                  <span className="catalog-card-tag">{test.tag}</span>
                </div>
                <div className="catalog-card-art" aria-hidden="true">
                  <TestArt test={test} className="catalog-art-svg" />
                </div>
                <h3 className="catalog-card-name">{test.name}</h3>
                <p className="catalog-card-short">{test.short}</p>
                <span className="catalog-card-open">打开条目</span>
              </a>
            </li>
          ) : null,
        )}
      </ul>
    </div>
  )
}
