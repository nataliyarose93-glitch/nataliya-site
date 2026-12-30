import type { KeyboardEvent, ReactNode } from 'react'

type Props = {
  /** The slider. */
  children: ReactNode
  /** Conditions above it, answers below it. */
  above?: ReactNode
  below?: ReactNode
  button: string
  disabled: boolean
  onStart: () => void
}

/** A slider with the button that commits to it. Enter on the slider commits too. */
export function Commit({ children, above, below, button, disabled, onStart }: Props) {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement && !disabled) onStart()
  }
  return (
    <div className="d-dock">
      {above}
      <div className="g-dock-row" onKeyDown={onKeyDown}>
        {children}
        <button type="button" className="g-btn" disabled={disabled} onClick={onStart}>
          {button}
        </button>
      </div>
      {below}
    </div>
  )
}
