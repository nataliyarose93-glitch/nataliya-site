import { CHOICES, efficiencyAt, EXAMPLE_POWER, exampleInputRange, whyOf, type Plan } from '../data/power'

/** Why the supply is built this way, and where the limits come from. */
export function PowerSources({ plan }: { plan: Plan }) {
  const range = plan.watts === EXAMPLE_POWER ? exampleInputRange() : undefined
  return (
    <div className="power-how">
      <p className="power-why">{whyOf(plan)}</p>
      <p>上面是示意图，不是电路图。线越粗，电流越大。</p>
      {range ? <p>关卡里的例子，输入 {range}。</p> : null}
      <p>
        下面是常见的做法，不是规定，也不是可以照抄的设计。同样的功率，不同的工程师会有不同的选择。插座、电线和断路器能长期承受多少，要按当地规范，由电工来定。
      </p>
      <p>
        电流按 220 V、满载、功率因数 0.99 算。这个功率的效率按 {(efficiencyAt(plan.watts) * 100).toFixed(1)}%
        估算，实际产品有高有低，热也会跟着差不少。
      </p>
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
    </div>
  )
}
