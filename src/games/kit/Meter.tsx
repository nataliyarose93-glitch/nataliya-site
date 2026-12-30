import type { CSSProperties } from 'react'

type Props = {
  label: string
  value: number
  max: number
  text: string
  /** The range to stay in. Leave out for a plain bar. */
  goal?: [number, number]
  goalText?: string
}

/** A bar with a target zone. Turns green inside it and amber above it. */
export function Meter({ label, value, max, text, goal, goalText }: Props) {
  const share = (v: number) => Math.max(0, Math.min(1, v / max))
  const state = !goal ? 'plain' : value > goal[1] ? 'high' : value < goal[0] ? 'low' : 'good'
  return (
    <div className={`g-meter is-${state}`}>
      <div className="g-meter-head">
        <span>{label}</span>
        <strong>{text}</strong>
      </div>
      <div className="g-meter-bar">
        {goal ? (
          <i className="g-meter-goal" style={{ '--from': share(goal[0]), '--to': share(goal[1]) } as CSSProperties} />
        ) : null}
        <i className="g-meter-fill" style={{ '--at': share(value) } as CSSProperties} />
      </div>
      {goalText ? <small>{goalText}</small> : null}
    </div>
  )
}
