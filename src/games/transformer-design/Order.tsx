import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Layer } from './physics'
import { NAMES } from './tasks'

const FULL_NAMES: Record<Layer, string> = { p: '原边', s: '副边' }

const swap = (order: Layer[], a: number, b: number) => order.map((l, i) => (i === a ? order[b] : i === b ? order[a] : l))
/** Carries one layer past its neighbours. */
function carry(order: Layer[], from: number, to: number) {
  const next = [...order]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

type Props = { value: Layer[]; onChange: (order: Layer[]) => void; disabled?: boolean; /** Shown instead of how the tiles work. */ todo?: string }

/** The winding as a row of tiles: tap two to swap them, drag one, or pick it up and use the arrow keys. */
export function Order({ value, onChange, disabled, todo }: Props) {
  const row = useRef<HTMLDivElement>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const [at, setAt] = useState(0)
  /** A drag can cross several tiles before React renders again, so it keeps its own copy. */
  const drag = useRef<{ at: number; order: Layer[]; moved: boolean } | null>(null)

  const focus = (i: number) => {
    setAt(i)
    row.current?.querySelectorAll('button')[i]?.focus({ preventScroll: true })
  }
  const tap = (i: number) => {
    if (picked === null) setPicked(i)
    else {
      if (picked !== i) onChange(swap(value, picked, i))
      setPicked(null)
    }
    focus(i)
  }
  const down = (e: PointerEvent, i: number) => {
    if (e.button !== 0 || !e.isPrimary || disabled) return
    drag.current = { at: i, order: value, moved: false }
    row.current?.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d || !row.current) return
    const box = row.current.getBoundingClientRect()
    const i = Math.max(0, Math.min(value.length - 1, Math.floor(((e.clientX - box.left) / box.width) * value.length)))
    if (i === d.at) return
    d.order = carry(d.order, d.at, i)
    d.at = i
    d.moved = true
    setPicked(i)
    onChange(d.order)
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (!d.moved) return tap(d.at)
    setPicked(null)
    focus(d.at)
  }
  const cancel = () => {
    drag.current = null
    setPicked(null)
  }
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') return setPicked(null)
    const by = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
    const to = at + by
    if (!by) return
    e.preventDefault()
    if (to < 0 || to >= value.length) return
    if (picked === at) {
      onChange(carry(value, at, to))
      setPicked(to)
    }
    focus(to)
  }

  return (
    <div className={`sand-order${disabled ? ' is-off' : ''}`}>
      <div className="sand-row" ref={row} role="group" aria-label="绕组排布，从中柱到外壁" onKeyDown={key} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}>
        {value.map((layer, i) => (
          <button
            key={i}
            type="button"
            disabled={disabled}
            tabIndex={i === at ? 0 : -1}
            data-main-control={i === at ? '' : undefined}
            className={`sand-tile is-${layer}${picked === i ? ' is-picked' : ''}`}
            aria-pressed={picked === i}
            aria-label={`第 ${i + 1} 层，${FULL_NAMES[layer]}`}
            onPointerDown={(e) => down(e, i)}
            // Pointers are handled above; this is for the keyboard and for screen readers.
            onClick={(e) => {
              if (e.detail === 0) tap(i)
            }}
            onFocus={() => setAt(i)}
          >
            {NAMES[layer]}
          </button>
        ))}
      </div>
      <p className="sand-ends">
        <span>靠中柱</span>
        <b>{picked === null ? (todo ? `${todo}（点两层互换，也可以拖）` : '点两层互换，也可以拖') : '再点一层，和它互换'}</b>
        <span>靠外壁</span>
      </p>
    </div>
  )
}
