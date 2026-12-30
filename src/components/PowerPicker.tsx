import type { SyntheticEvent } from 'react'
import { POWERS, powerParts, powerText, PRESETS } from '../data/power'
import { Slider } from '../games/kit/Slider'
import '../games/kit/kit.css'
import { choosePower, usePower } from '../lib/power'
import { Fold } from './Fold'

type Props = {
  /** Open: the big slider and the presets. Closed: one slim row above the drawing. */
  open: boolean
  onDone: () => void
  onReopen: () => void
}

export function PowerPicker({ open, onDone, onReopen }: Props) {
  const watts = usePower()
  const [value, unit] = watts === null ? ['还没选', ''] : powerParts(watts)
  /**
   * Before the first pick the thumb already rests on the lowest power, so choosing that one fires no change event.
   * Waits a tick because on touch the slider may take its new value only after the finger lifts.
   */
  const settle = (input: HTMLInputElement, then?: () => void) => {
    setTimeout(() => {
      if (watts === null) choosePower(POWERS[Number(input.value)])
      then?.()
    })
  }
  const slider = (e: SyntheticEvent) => (e.target instanceof HTMLInputElement ? e.target : null)
  return (
    <>
      <div
        className={`g power-pick${open ? '' : ' is-slim'}${watts === null ? ' is-unset' : ''}`}
        data-tone="blue"
        onPointerDown={(e) => {
          const input = slider(e)
          // On the window, because the pointer may be let go anywhere on the page.
          if (input && open) window.addEventListener('pointerup', () => settle(input, onDone), { once: true })
        }}
        onKeyUp={(e) => {
          const input = slider(e)
          if (input && /^(Arrow|Page|Home|End)/.test(e.key)) settle(input)
          if (input && open && e.key === 'Enter') settle(input, onDone)
        }}
      >
        {open ? null : (
          <h1 className="power-title" data-page-title tabIndex={-1}>
            <span>你选的 </span>
            {value} {unit}
            <span> 电源</span>
          </h1>
        )}
        <Slider
          label="输出功率"
          unit={unit}
          value={watts === null ? 0 : POWERS.indexOf(watts)}
          onChange={(i) => choosePower(POWERS[Math.round(i)])}
          min={0}
          max={POWERS.length - 1}
          format={() => value}
          ends={[powerText(POWERS[0]), powerText(POWERS[POWERS.length - 1])]}
        />
        {open ? null : (
          <button type="button" className="quiet-btn" onClick={onReopen}>
            换一个
          </button>
        )}
      </div>
      <Fold open={open}>
        <ul className="power-presets" aria-label="常见的功率">
          {PRESETS.map((p) => (
            <li key={p.watts}>
              <button
                type="button"
                aria-pressed={p.watts === watts}
                onClick={() => {
                  choosePower(p.watts)
                  onDone()
                }}
              >
                <strong>{powerText(p.watts)}</strong>
                <span>{p.like}</span>
              </button>
            </li>
          ))}
        </ul>
      </Fold>
    </>
  )
}
