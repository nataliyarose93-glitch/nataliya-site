import { useRef, type KeyboardEvent, type PointerEvent } from 'react'

type Props = {
  /** Percent, one per slice. */
  values: number[]
  onChange: (index: number, value: number) => void
  max: number
  step: number
  /** The column used last. */
  at: number
  onAt: (index: number) => void
  free: (index: number) => boolean
  onEnter: () => void
}

/**
 * On-times as columns: drag across them to paint, or walk with ← → and change with ↑ ↓.
 * One tab stop, on the column used last.
 */
export function Columns({ values, onChange, max, step, at, onAt, free, onEnter }: Props) {
  const pad = useRef<HTMLDivElement>(null)
  const last = useRef<{ x: number; y: number; index: number; done: boolean } | null>(null)

  const set = (index: number, value: number) => {
    if (free(index)) onChange(index, Math.max(0, Math.min(max, Math.round(value / step) * step)))
  }

  /**
   * A column takes the height of the stroke at its middle. Taking the height where the stroke leaves
   * would skew every hump to one side. Moving up or down inside a column always sets it.
   */
  const paint = (e: PointerEvent) => {
    const box = pad.current!.getBoundingClientRect()
    const wide = box.width / values.length
    const x = Math.max(0, Math.min(box.width - 1, e.clientX - box.left))
    const y = e.clientY - box.top
    const index = Math.floor(x / wide)
    const height = (y: number) => (1 - y / box.height) * max
    const from = last.current ?? { x, y, index, done: false }
    let done = from.index === index && from.done
    for (let i = Math.min(from.index, index); i <= Math.max(from.index, index); i++) {
      const middle = (i + 0.5) * wide
      if ((from.x - middle) * (x - middle) > 0 || from.x === x) continue
      set(i, height(from.y + ((y - from.y) * (middle - from.x)) / (x - from.x)))
      if (i === index) done = true
    }
    if (!done || Math.abs(y - from.y) > Math.abs(x - from.x)) set(index, height(y))
    last.current = { x, y, index, done }
    if (free(index)) onAt(index)
  }

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    if (e.key === 'Enter') return onEnter()
    const go = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    const by = { ArrowUp: step, ArrowDown: -step, PageUp: step * 5, PageDown: -step * 5 }[e.key]
    if (go === undefined && by === undefined) return
    e.preventDefault()
    if (by !== undefined) return set(index, values[index] + by)
    const next = Math.max(0, Math.min(values.length - 1, index + go!))
    if (!free(next)) return
    onAt(next)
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
          className={`pfc-col${i === at ? ' is-now' : ''}${free(i) ? '' : ' is-fixed'}`}
          role="slider"
          tabIndex={i === at ? 0 : -1}
          data-main-control={i === at ? '' : undefined}
          aria-label={`第 ${i + 1} 段`}
          aria-disabled={!free(i)}
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={max}
          aria-valuenow={v}
          aria-valuetext={`接通 ${v}%`}
          onFocus={() => onAt(i)}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          <i style={{ height: `${(v / max) * 100}%` }} />
          <b>{Math.round(v)}</b>
        </div>
      ))}
    </div>
  )
}
