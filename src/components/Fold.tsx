import type { ReactNode } from 'react'

/** Folds smoothly. While folded, its content takes no focus and is not read out. */
export function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className={`fold${open ? ' is-open' : ''}`} inert={!open}>
      <div>{children}</div>
    </div>
  )
}
