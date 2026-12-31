import { useEffect, useRef } from 'react'

/**
 * The button or question just answered is gone, so hand the keyboard on to what replaced it. Goes on the
 * element that holds the controls, with `tabIndex={-1}`.
 */
export function useHandOver(stage: number | string, atOnce = false) {
  const dock = useRef<HTMLDivElement>(null)
  const last = useRef<number | string | undefined>(atOnce ? undefined : stage)
  useEffect(() => {
    if (last.current === stage) return
    last.current = stage
    // While the picture is being drawn nothing can be used, but the keys must not reach the page.
    const control = dock.current?.querySelector<HTMLElement>('[data-main-control]:not(:disabled)')
    ;(control ?? dock.current)?.focus({ preventScroll: true })
  }, [stage])
  return dock
}
