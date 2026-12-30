import type { KeyboardEvent, ReactNode } from 'react'

type Props = { button: string; disabled: boolean; onGo: () => void; children: ReactNode }

/** A control and the button that commits to it. Enter on the control does the same. */
export function Commit({ button, disabled, onGo, children }: Props) {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement && !disabled) onGo()
  }
  return (
    <div className="g-dock-row" onKeyDown={onKeyDown}>
      {children}
      <button type="button" className="g-btn" disabled={disabled} onClick={onGo}>
        {button}
      </button>
    </div>
  )
}
