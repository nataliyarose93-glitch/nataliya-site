import type { KeyboardEvent, ReactNode } from 'react'
import './see.css'

type Props = {
  button: string
  disabled: boolean
  onGo: () => void
  /** Conditions above the control, answers below it. */
  above?: ReactNode
  below?: ReactNode
  children: ReactNode
}

/** A control and the button that commits to it. Enter on the control does the same. */
export function Commit({ button, disabled, onGo, above, below, children }: Props) {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement && !disabled) onGo()
  }
  return (
    <div className="s-dock">
      {above}
      <div className="g-dock-row" onKeyDown={onKeyDown}>
        {children}
        <button type="button" className="g-btn" disabled={disabled} onClick={onGo}>
          {button}
        </button>
      </div>
      {below}
    </div>
  )
}
