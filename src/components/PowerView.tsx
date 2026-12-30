import {
  ampsText,
  CHOICES,
  DEFAULT_POWER,
  efficiencyAt,
  exampleInputRange,
  heatText,
  mainsNote,
  planAt,
  powerText,
  TOPOLOGY_NAME,
  VOUT,
  whyOf,
  type Plan,
} from '../data/power'
import { usePower } from '../lib/power'
import { PowerArt } from './PowerArt'

const COUNT = { 1: '一', 2: '两', 3: '三', 4: '四' }

/** `key` restarts the short highlight whenever the text changes. */
function Fact({ name, value, note }: { name: string; value: string; note: string }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>
        <strong>{value}</strong>
        <span key={note}>{note}</span>
      </dd>
    </div>
  )
}

const howBuilt = ({ switches, phases, modules }: Plan) =>
  `${modules > 1 ? `每台${COUNT[switches]}只开关` : `${COUNT[switches]}只开关`}，PFC ${COUNT[phases]}路`

export function PowerView() {
  const plan = planAt(usePower())
  const { mains, modules, topology } = plan
  const why = whyOf(plan)
  const range = plan.watts === DEFAULT_POWER ? exampleInputRange() : undefined
  return (
    <section className="power-view" aria-labelledby="power-view-title">
      <h2 id="power-view-title">{powerText(plan.watts)}，通常这样造</h2>
      <PowerArt plan={plan} />
      <p className="power-why" aria-live="polite">
        <span key={why}>{why}</span>
      </p>
      <dl className="power-facts">
        <Fact
          name={mains === 'three' ? '市电电流，每根相线' : '市电电流'}
          value={ampsText(plan.inputAmps)}
          note={mainsNote(plan)}
        />
        <Fact
          name={`${VOUT} V 输出电流`}
          value={ampsText(plan.outputAmps)}
          note={
            modules > 1
              ? `${COUNT[modules]}台分担，每台 ${ampsText(plan.moduleAmps)}`
              : plan.diodes
                ? '用二极管整流就行'
                : '用同步整流，少发热'
          }
        />
        <Fact name="要散掉的热" value={`约 ${heatText(plan.heat)}`} note={plan.fan ? '要用风扇吹' : '靠外壳散热就行'} />
        <Fact
          name="隔离变换"
          value={`${TOPOLOGY_NAME[topology]}${modules > 1 ? ` × ${modules}` : ''}`}
          note={howBuilt(plan)}
        />
      </dl>
      {range ? <p className="power-range">关卡里的例子，输入 {range}。</p> : null}
      <details className="power-how">
        <summary>这些分界是怎么来的</summary>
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
      </details>
    </section>
  )
}
