import { useState } from 'react'

const keyFor = (stageId: string) => `nataliya:checklist:${stageId}`

/** Stored by item text, so editing the copy un-ticks an item instead of ticking the wrong one. */
function load(stageId: string, items: string[]): Set<string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(keyFor(stageId)) ?? '[]')
    return new Set(Array.isArray(saved) ? items.filter((i) => saved.includes(i)) : [])
  } catch {
    return new Set()
  }
}

export function Checklist({ stageId, items }: { stageId: string; items: string[] }) {
  const [done, setDone] = useState(() => load(stageId, items))

  const update = (next: Set<string>) => {
    setDone(next)
    try {
      localStorage.setItem(keyFor(stageId), JSON.stringify([...next]))
    } catch {
      // Ticks still work for this visit when storage is unavailable.
    }
  }

  const toggle = (item: string) => {
    const next = new Set(done)
    if (!next.delete(item)) next.add(item)
    update(next)
  }

  return (
    <div className="check">
      <div className="check-meter">
        <span className="check-count" aria-live="polite">
          <strong>{done.size}</strong> / {items.length} 已确认
        </span>
        <span className="check-bar" aria-hidden="true">
          {items.map((item, i) => (
            <span key={item} className={i < done.size ? 'is-on' : undefined} />
          ))}
        </span>
        <button
          type="button"
          className="check-reset"
          disabled={done.size === 0}
          onClick={() => update(new Set())}
        >
          清空
        </button>
      </div>
      <ul className="check-list">
        {items.map((item) => (
          <li key={item}>
            <label className="check-item">
              <input type="checkbox" checked={done.has(item)} onChange={() => toggle(item)} />
              <span className="check-box" aria-hidden="true" />
              <span>{item}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="check-note">勾选记录只保存在本机浏览器中。</p>
    </div>
  )
}
