import { TESTS, type TestCard } from '../data/tests'
import { splitFlow, splitList } from './sectionViews'
import { TestArt } from './testArt'

export const ALL_CATEGORY = '全部'

export function DirectoryRail({
  categories,
  category,
  onCategory,
  items,
  activeId,
  onPick,
}: {
  categories: { name: string; count: number }[]
  category: string
  onCategory: (cat: string) => void
  items: TestCard[]
  activeId: string
  onPick: (test: TestCard) => void
}) {
  return (
    <aside className="rail" aria-label="测试目录侧栏">
      <div className="rail-filters" role="toolbar" aria-label="按类别筛选">
        {categories.map((cat) => {
          const on = category === cat.name
          return (
            <button
              key={cat.name}
              type="button"
              className={`cat-pill${on ? ' is-on' : ''}`}
              aria-pressed={on}
              onClick={() => onCategory(cat.name)}
            >
              <span>{cat.name}</span>
              <span className="cat-count">{cat.count}</span>
            </button>
          )
        })}
      </div>

      <div className="rail-list" role="list">
        {items.length === 0 ? (
          <div className="rail-empty">未找到匹配的测试条目</div>
        ) : (
          items.map((test) => {
            const absIdx = TESTS.findIndex((t) => t.id === test.id)
            const on = test.id === activeId
            return (
              <button
                key={test.id}
                type="button"
                role="listitem"
                className={`rail-item${on ? ' is-active' : ''}`}
                aria-current={on ? 'true' : undefined}
                onClick={() => onPick(test)}
              >
                <div className="rail-thumb" aria-hidden="true">
                  <TestArt test={test} className="rail-thumb-svg" />
                </div>
                <div className="rail-meta">
                  <div className="rail-row">
                    <span className="rail-idx">
                      LAB-{String(absIdx + 1).padStart(2, '0')}
                    </span>
                    <span className="rail-tag">{test.tag}</span>
                  </div>
                  <p className="rail-name">{test.name}</p>
                  <p className="rail-short">{test.short}</p>
                </div>
              </button>
            )
          })
        )}
      </div>

      <div className="rail-foot">
        <span>↑ ↓ 切换条目</span>
        <span>/ 搜索</span>
      </div>
    </aside>
  )
}

export function OverviewGallery({
  categories,
  category,
  onCategory,
  items,
  activeId,
  onPick,
}: {
  categories: { name: string; count: number }[]
  category: string
  onCategory: (cat: string) => void
  items: TestCard[]
  activeId: string
  onPick: (test: TestCard) => void
}) {
  return (
    <main className="gallery-wrap">
      <header className="gallery-hero">
        <div>
          <p className="gallery-kicker">NATALIYA · LAB BENCH INDEX</p>
          <h1 className="gallery-title">功率与安规测试总览</h1>
          <p className="gallery-desc">
            共收录 {TESTS.length}{' '}
            项常用台架测试，涵盖开关动态、电源质量、整机验证与保护安规。点击任意卡片进入工作台查看接线方法、选型依据与交互式测试步骤。
          </p>
        </div>

        <div className="gallery-filters" role="toolbar" aria-label="按类别筛选">
          {categories.map((cat) => {
            const on = category === cat.name
            return (
              <button
                key={cat.name}
                type="button"
                className={`cat-pill${on ? ' is-on' : ''}`}
                aria-pressed={on}
                onClick={() => onCategory(cat.name)}
              >
                <span>{cat.name}</span>
                <span className="cat-count">{cat.count}</span>
              </button>
            )
          })}
        </div>
      </header>

      {items.length === 0 ? (
        <div className="rail-empty">没有符合当前搜索条件的测试条目</div>
      ) : (
        <div className="gallery-grid" role="list">
          {items.map((test) => {
            const absIdx = TESTS.findIndex((t) => t.id === test.id)
            const on = test.id === activeId
            const equipCount = splitList(test.sections.equipment).length
            const stepCount = splitFlow(test.sections.steps).length
            return (
              <button
                key={test.id}
                type="button"
                role="listitem"
                className={`gallery-card${on ? ' is-active' : ''}`}
                onClick={() => onPick(test)}
              >
                <div className="gallery-card-screen" aria-hidden="true">
                  <TestArt test={test} className="gallery-card-svg" />
                </div>
                <div className="gallery-card-body">
                  <div className="gallery-card-top">
                    <span className="code-badge">
                      LAB-{String(absIdx + 1).padStart(2, '0')}
                    </span>
                    <span className="tag-badge">{test.tag}</span>
                  </div>
                  <h2 className="gallery-card-name">{test.name}</h2>
                  <p className="gallery-card-short">{test.short}</p>
                  <div className="gallery-card-foot">
                    <span>
                      {equipCount} 设备 · {stepCount} 步骤
                    </span>
                    <span className="gallery-card-cta">打开台架 →</span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </main>
  )
}
