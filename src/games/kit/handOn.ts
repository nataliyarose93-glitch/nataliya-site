import { useEffect, useRef, type KeyboardEvent } from 'react'

/** The button just pressed is gone, so hand the keyboard on to what replaced it. */
export function useHandOn(stage: number) {
  const dock = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (stage > 0) dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
  }, [stage])
  return dock
}
/** Enter on a slider commits. */
export const onEnter = (act: () => void) => (e: KeyboardEvent) => {
  if (e.key === 'Enter' && e.target instanceof HTMLInputElement) act()
}
