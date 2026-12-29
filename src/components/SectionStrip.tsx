import { useEffect, useRef, useState } from 'react'

export type StripItem = { key: string; label: string; href: string; warn?: boolean }

/** Sticky chapter strip that marks the section being read. */
export function SectionStrip({ items }: { items: StripItem[] }) {
  const stripRef = useRef<HTMLElement>(null)
  const [current, setCurrent] = useState(items[0].key)
  const keys = items.map((i) => i.key).join(',')

  useEffect(() => {
    const order = keys.split(',')
    const visible = new Set<string>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const key = e.target.id.replace('section-', '')
          if (e.isIntersecting) visible.add(key)
          else visible.delete(key)
        }
        const first = order.find((key) => visible.has(key))
        if (first) setCurrent(first)
      },
      { rootMargin: '-18% 0px -62% 0px' },
    )
    for (const key of order) {
      const el = document.getElementById(`section-${key}`)
      if (el) observer.observe(el)
    }
    return () => observer.disconnect()
  }, [keys])

  useEffect(() => {
    const strip = stripRef.current
    const link = strip?.querySelector<HTMLElement>('[aria-current]')
    if (strip && link && strip.scrollWidth > strip.clientWidth) {
      strip.scrollTo({ left: link.offsetLeft - (strip.clientWidth - link.offsetWidth) / 2 })
    }
  }, [current])

  return (
    <nav ref={stripRef} className="section-strip" aria-label="快速跳转章节">
      {items.map((item, i) => (
        <a
          key={item.key}
          href={item.href}
          className={`strip-link${item.warn ? ' is-warn' : ''}`}
          aria-current={item.key === current ? 'location' : undefined}
        >
          <span className="strip-idx">{String(i + 1).padStart(2, '0')}</span>
          <span>{item.label}</span>
        </a>
      ))}
    </nav>
  )
}
