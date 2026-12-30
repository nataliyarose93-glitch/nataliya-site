import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

type Props = {
  /** Percent, one per slice. */
  values: number[]
  onChange: (index: number, value: number) => void
  max: number
  step: number
}

/**
 * On-times as columns: drag across them to paint, or walk with ← → and change with ↑ ↓.
 * One tab stop, on the column used last.
 */
export function Columns({ values, onChange, max, step }: Props) {
  const pad = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(Math.floor(values.length / 2) - 1)
  const last = useRef<{ index: number; value: number } | null>(null)

  const set = (index: number, value: number) =>
    onChange(index, Math.max(0, Math.min(max, Math.round(value / step) * step)))

  const paint = (e: PointerEvent) => {
    const box = pad.current!.getBoundingClientRect()
    const index = Math.max(0, Math.min(values.length - 1, Math.floor(((e.clientX - box.left) / box.width) * values.length)))
    const value = (1 - (e.clientY - box.top) / box.height) * max
    // A fast stroke skips columns, so fill in the ones between two events.
    const from = last.current ?? { index, value }
    const span = Math.abs(index - from.index)
    for (let k = span > 0 ? 1 : 0; k <= span; k++) {
      const share = span ? k / span : 1
      set(from.index + Math.sign(index - from.index) * k, from.value + (value - from.value) * share)
    }
    last.current = { index, value }
    setAt(index)
  }

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const go = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    const by = { ArrowUp: step, ArrowDown: -step, PageUp: step * 5, PageDown: -step * 5 }[e.key]
    if (go === undefined && by === undefined) return
    e.preventDefault()
    if (by !== undefined) return set(index, values[index] + by)
    const next = Math.max(0, Math.min(values.length - 1, index + go!))
    setAt(next)
    ;(pad.current!.children[next] as HTMLElement).focus()
  }

  return (
    <div
      ref={pad}
      className="pfc-pad"
      role="group"
      aria-label="每一小段接通多久"
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.preventDefault()
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
        e.currentTarget.setPointerCapture(e.pointerId)
        last.current = null
        paint(e)
      }}
      onPointerMove={(e) => {
        if (last.current && e.currentTarget.hasPointerCapture(e.pointerId)) paint(e)
      }}
      onPointerUp={() => (last.current = null)}
      onPointerCancel={() => (last.current = null)}
    >
      {values.map((v, i) => (
        <div
          key={i}
          className={`pfc-col${i === at ? ' is-now' : ''}`}
          role="slider"
          tabIndex={i === at ? 0 : -1}
          data-main-control={i === at ? '' : undefined}
          aria-label={`第 ${i + 1} 段`}
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={max}
          aria-valuenow={v}
          aria-valuetext={`接通 ${v}%`}
          onFocus={() => setAt(i)}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          <i style={{ height: `${(v / max) * 100}%` }} />
          <b>{Math.round(v)}</b>
        </div>
      ))}
    </div>
  )
}
