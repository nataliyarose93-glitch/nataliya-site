import { useEffect, useRef, useState, type PointerEvent } from 'react'

/**
 * A button that counts for as long as it is held: by finger or mouse, or with Space from anywhere on
 * the page except on another button. Letting go counts anywhere. Put `button` on the button and
 * `press` on every `onPointerDown` that should start it.
 */
export function useHold(live: boolean) {
  const [down, setDown] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!live) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== ' ' && !(e.key === 'Enter' && e.target === button.current)) return
      const at = e.target instanceof HTMLElement ? e.target.closest('button, a, summary, input[type=text], input[type=search]') : null
      if (at && at !== button.current) return
      e.preventDefault()
      if (!e.repeat) setDown(e.type === 'keydown')
    }
    const up = () => setDown(false)
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', key)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('blur', up)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', key)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('blur', up)
    }
  }, [live])
  const press = (e: PointerEvent) => {
    if (e.button === 0) setDown(true)
  }
  return { down, release: () => setDown(false), press, button }
}
