import { POWERS, powerParts, powerText, PRESETS } from '../data/power'
import { Slider } from '../games/kit/Slider'
import '../games/kit/kit.css'
import { choosePower, usePower } from '../lib/power'

export function PowerPicker() {
  const watts = usePower()
  return (
    <div className="g power-pick" data-tone="blue">
      <Slider
        label="输出功率"
        hint="拖一拖，或者选一个"
        unit={powerParts(watts)[1]}
        value={POWERS.indexOf(watts)}
        onChange={(i) => choosePower(POWERS[Math.round(i)])}
        min={0}
        max={POWERS.length - 1}
        format={() => powerParts(watts)[0]}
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
    </div>
  )
}
