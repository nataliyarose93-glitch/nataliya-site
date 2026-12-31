import { useEffect, useId, useRef, useState } from 'react'
import { cleanEntry } from './numbers'
import './theory.css'

export type Field = { id: string; label: string; unit: string }

type Props = {
  fields: Field[]
  values: Record<string, string>
  onChange: (values: Record<string, string>) => void
  /** Goes up each time the numbers were nearly right and wait for a correction. */
  redo: number
}

const KEYS = ['1', '2', '3', '4', '5', '⌫', '6', '7', '8', '9', '0', '.']

/**
 * Numbers to work out and type in. A touch screen gets its own two rows of keys, because the keyboard of a
 * phone would cover the waveform and the given values. `theory.css` shows them under the same condition.
 */
export function Entry({ fields, values, onChange, redo }: Props) {
  const id = useId()
  const [active, setActive] = useState(fields[0].id)
  /** The next key starts a new number, as after coming back to a field. Safari drops a selection, so it cannot tell. */
  const fresh = useRef(true)
  useEffect(() => {
    fresh.current = true
  }, [redo])
  const inputs = useRef(new Map<string, HTMLInputElement>())
  const [touch] = useState(() => window.matchMedia('(pointer: coarse), (max-width: 720px)').matches)
  const set = (field: string, text: string) => onChange({ ...values, [field]: cleanEntry(text) })
  const press = (key: string) => {
    const now = values[active] ?? ''
    set(active, key === '⌫' ? now.slice(0, -1) : fresh.current ? key : now + key)
    fresh.current = false
  }
  return (
    <div className="t-entry">
      <div className="t-fields">
        {fields.map((f, i) => (
          <label key={f.id} className={`t-field${active === f.id ? ' is-active' : ''}`} htmlFor={`${id}-${f.id}`}>
            <span>{f.label}</span>
            <input
              ref={(el) => {
                if (el) inputs.current.set(f.id, el)
              }}
              id={`${id}-${f.id}`}
              type="text"
              inputMode={touch ? 'none' : 'decimal'}
              enterKeyHint={i < fields.length - 1 ? 'next' : 'go'}
              autoComplete="off"
              placeholder="？"
              data-main-control={i === 0 || undefined}
              value={values[f.id] ?? ''}
              onFocus={(e) => {
                setActive(f.id)
                fresh.current = true
                e.target.select()
              }}
              // There is no caret to place with these keys: a tap means the whole number.
              onClick={(e) => {
                if (!touch) return
                fresh.current = true
                e.currentTarget.select()
              }}
              onChange={(e) => {
                fresh.current = false
                set(f.id, e.target.value)
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || i === fields.length - 1) return
                e.preventDefault()
                inputs.current.get(fields[i + 1].id)?.focus()
              }}
            />
            <small>{f.unit}</small>
          </label>
        ))}
      </div>
      <div className="t-keys" role="group" aria-label="数字键">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            tabIndex={-1}
            aria-label={key === '⌫' ? '删掉一位' : key === '.' ? '小数点' : key}
            // The field keeps the focus, so a keyboard goes on working too.
            onPointerDown={(e) => e.preventDefault()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => press(key)}
          >
            {key}
          </button>
        ))}
      </div>
    </div>
  )
}
