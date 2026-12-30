import {
  ampsText,
  CHOICES,
  efficiencyAt,
  EXAMPLE_POWER,
  exampleInputRange,
  heatText,
  mainsNote,
  VOUT,
  type Plan,
} from '../data/power'
import { Heat } from './supplyArt'

/** The three figures that grow with the power. */
export function PowerFacts({ plan }: { plan: Plan | null }) {
  const range = plan?.watts === EXAMPLE_POWER ? exampleInputRange() : undefined
  return (
    <>
      <dl className="power-facts">
        <div>
          <dt>{plan?.mains === 'three' ? '市电电流，每根相线' : '市电电流'}</dt>
          <dd>
            <strong>{plan ? ampsText(plan.inputAmps) : '？'}</strong>
            {plan ? <span>{mainsNote(plan)}</span> : null}
          </dd>
        </div>
        <div>
          <dt>{VOUT} V 输出电流</dt>
          <dd>
            <strong>{plan ? ampsText(plan.outputAmps) : '？'}</strong>
          </dd>
        </div>
        <div>
          <dt>要散掉的热</dt>
          <dd>
            <strong>{plan ? `约 ${heatText(plan.heat)}` : '？'}</strong>
            {plan ? <Heat plan={plan} /> : null}
          </dd>
        </div>
      </dl>
      {range ? <p className="power-range">关卡里的例子，输入 {range}。</p> : null}
    </>
  )
}

/** Where the limits come from. Closed by default. */
export function PowerSources({ plan }: { plan: Plan | null }) {
  return (
    <details className="power-how">
      <summary>这些分界是怎么来的</summary>
      <p>
        下面是常见的做法，不是规定，也不是可以照抄的设计。同样的功率，不同的工程师会有不同的选择。插座、电线和断路器能长期承受多少，要按当地规范，由电工来定。
      </p>
      {plan ? (
        <p>
          电流按 220 V、满载、功率因数 0.99 算。这个功率的效率按 {(efficiencyAt(plan.watts) * 100).toFixed(1)}%
          估算，实际产品有高有低，热也会跟着差不少。
        </p>
      ) : null}
      <ul>
        {CHOICES.map((c) => (
          <li key={c.name}>
            <strong>{c.name}</strong>
            <span>
              这里的分界：{c.here}。{c.range}。
            </span>
            <span>{c.why}</span>
            <span className="power-sources">
              来源：
              {c.sources.map((s) => (
                <a key={s.name} className="text-link" href={s.url} target="_blank" rel="noreferrer">
                  {s.name}
                </a>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}
