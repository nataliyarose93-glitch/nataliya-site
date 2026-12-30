import type { SyntheticEvent } from 'react'
import { POWERS, powerParts, powerText, PRESETS } from '../data/power'
import { Slider } from '../games/kit/Slider'
import '../games/kit/kit.css'
import { choosePower, usePower } from '../lib/power'

export function PowerPicker() {
  const watts = usePower()
  const [value, unit] = watts === null ? ['还没选', ''] : powerParts(watts)
  /**
   * Before the first pick the thumb already rests on the lowest power, so choosing that one fires no change event.
   * Waits a tick because on touch the slider may take its new value only after the finger lifts.
   */
  const settle = (e: SyntheticEvent) => {
    const input = e.target
    if (watts === null && input instanceof HTMLInputElement) setTimeout(() => choosePower(POWERS[Number(input.value)]))
  }
  return (
    <div
      className={`g power-pick${watts === null ? ' is-unset' : ''}`}
      data-tone="blue"
      onPointerUp={settle}
      onKeyUp={(e) => {
        if (/^(Arrow|Page|Home|End)/.test(e.key)) settle(e)
      }}
    >
      <Slider
        label="输出功率"
        hint="拖一拖，或者点一个"
        unit={unit}
        value={watts === null ? 0 : POWERS.indexOf(watts)}
        onChange={(i) => choosePower(POWERS[Math.round(i)])}
        min={0}
        max={POWERS.length - 1}
        format={() => value}
        ends={[powerText(POWERS[0]), powerText(POWERS[POWERS.length - 1])]}
      />
      <ul className="power-presets" aria-label="常见的功率">
        {PRESETS.map((p) => (
          <li key={p.watts}>
            <button type="button" aria-pressed={p.watts === watts} onClick={() => choosePower(p.watts)}>
              <strong>{powerText(p.watts)}</strong>
              <span>{p.like}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="power-danger">
        只看原理，别照着造。功率再小，里面也有市电和约 400 V，碰到可能致命，断电后也可能还有电。48 V 也不能短路：电流越大，电弧和烫伤越厉害，还可能起火。
      </p>
    </div>
  )
}
