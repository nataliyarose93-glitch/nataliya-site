import { useEffect, useId, useRef, useState } from 'react'

export type SectionNavItem = { key: string; label: string; href: string; caution?: boolean }

/** In-page chapter list: a sticky column on desktop, a sticky strip on narrow screens. */
export function SectionNav({ items }: { items: SectionNavItem[] }) {
  const id = useId()
  const listRef = useRef<HTMLOListElement>(null)
  const [current, setCurrent] = useState(items[0].key)
  const keys = items.map((i) => i.key).join(',')

  useEffect(() => {
    const targets = keys
      .split(',')
      .map((key) => document.getElementById(`section-${key}`))
      .filter((el) => el !== null)
    const visible = new Set<string>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const key = e.target.id.replace('section-', '')
          if (e.isIntersecting) visible.add(key)
          else visible.delete(key)
        }
        const first = keys.split(',').find((key) => visible.has(key))
        if (first) setCurrent(first)
      },
      { rootMargin: '-18% 0px -62% 0px' },
    )
    targets.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [keys])

  useEffect(() => {
    const list = listRef.current
    const link = list?.querySelector<HTMLElement>('[aria-current]')
    if (list && link && list.scrollWidth > list.clientWidth) {
      list.scrollTo({ left: link.offsetLeft - (list.clientWidth - link.offsetWidth) / 2 })
    }
  }, [current])

  return (
    <nav className="deck-nav" aria-labelledby={id}>
      <p id={id} className="deck-nav-title">
        章节
      </p>
      <ol ref={listRef} className="deck-nav-list">
        {items.map((item, i) => (
          <li key={item.key}>
            <a
              className={`deck-nav-link${item.caution ? ' is-caution' : ''}`}
              href={item.href}
              aria-current={item.key === current ? 'location' : undefined}
            >
              <span className="deck-nav-idx">{String(i + 1).padStart(2, '0')}</span>
              <span>{item.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}
