import { useEffect, useRef, type CSSProperties } from 'react'

type Props = {
  /** Plain name first; the technical term belongs on the discovery card. */
  label: string
  /** What the parameter means, in one short line. */
  hint?: string
  unit: string
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  /** Equal steps multiply the value instead of adding to it. */
  log?: boolean
  format?: (value: number) => string
  /** What the two ends mean, such as 慢 and 快. */
  ends?: [string, string]
  disabled?: boolean
  /** For rounds with two or three of them. */
  compact?: boolean
}

const LOG_STEPS = 120

/** One parameter: drag, tap − and + (hold to repeat), or use the arrow keys. */
export function Slider({ label, hint, unit, value, onChange, min, max, step = 1, log, format, ends, disabled, compact }: Props) {
  const ratio = log ? Math.log(max / min) / LOG_STEPS : 0
  const toPos = (v: number) => (log ? Math.log(v / min) / ratio : v)
  const toValue = (pos: number) => (log ? min * Math.exp(pos * ratio) : pos)
  const lo = log ? 0 : min
  const hi = log ? LOG_STEPS : max
  const by = log ? 1 : step
  const pos = toPos(value)

  const latest = useRef<{ pos: number; move: (by: number) => void }>({ pos, move: () => {} })
  useEffect(() => {
    latest.current = {
      pos,
      move: (d) => onChange(toValue(Math.max(lo, Math.min(hi, Math.round((pos + d) / by) * by)))),
    }
  })
  const timer = useRef(0)
  const stop = () => window.clearInterval(timer.current)
  useEffect(() => stop, [])
  const hold = (d: number) => {
    stop()
    latest.current.move(d)
    let waited = 0
    timer.current = window.setInterval(() => {
      waited += 60
      if (waited > 360) latest.current.move(d)
    }, 60)
  }

  const shown = format ? format(value) : String(Math.round(value))
  const nudge = (d: number, sign: string, name: string) => (
    <button
      type="button"
      className="g-nudge"
      disabled={disabled}
      aria-label={`${label}${name}一点`}
      onPointerDown={(e) => {
        if (e.button === 0) hold(d)
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      // A pointer already moved it on the way down; this is for the keyboard.
      onClick={(e) => {
        if (e.detail === 0) latest.current.move(d)
      }}
    >
      {sign}
    </button>
  )

  return (
    <div className={`g-slider${compact ? ' is-compact' : ''}${disabled ? ' is-off' : ''}`}>
      <div className="g-slider-head">
        <span className="g-slider-label">
          {label}
          {hint ? <small>{hint}</small> : null}
        </span>
        <output className="g-slider-value">
          {shown}
          <small>{unit}</small>
        </output>
      </div>
      <div className="g-slider-row">
        {nudge(-by, '−', '减')}
        <input
          type="range"
          disabled={disabled}
          data-main-control
          aria-label={label}
          aria-valuetext={`${shown} ${unit}`}
          min={lo}
          max={hi}
          step={by}
          value={pos}
          style={{ '--at': (pos - lo) / (hi - lo) } as CSSProperties}
          onChange={(e) => onChange(toValue(Number(e.target.value)))}
        />
        {nudge(by, '+', '加')}
      </div>
      {ends ? (
        <div className="g-slider-ends" aria-hidden="true">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </div>
      ) : null}
    </div>
  )
}
