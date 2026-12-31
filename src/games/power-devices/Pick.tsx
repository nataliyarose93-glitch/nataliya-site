import { useId } from 'react'

type Props<T extends string> = {
  label: string
  options: { id: T; name: string; note: string }[]
  value: T
  onChange: (id: T) => void
  disabled?: boolean
}

/** One of a few things, with the arrow keys or a tap. */
export function Pick<T extends string>({ label, options, value, onChange, disabled }: Props<T>) {
  const name = useId()
  return (
    <fieldset className="pd-pick" disabled={disabled}>
      <legend>{label}</legend>
      <div>
        {options.map((o) => (
          <label key={o.id} className={o.id === value ? 'is-picked' : undefined}>
            <input type="radio" name={name} checked={o.id === value} data-main-control={o.id === value || undefined} onChange={() => onChange(o.id)} />
            <b>{o.name}</b>
            <small>{o.note}</small>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
