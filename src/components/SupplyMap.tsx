import { MAIN_LESSONS } from '../data/course'
import { planAt, powerText, VOUT } from '../data/power'
import { supplyAt, type SupplyBlock } from '../data/supply'
import type { Stars } from '../levels/types'
import { usePower } from '../lib/power'
import { href } from '../lib/route'

type StarMap = ReadonlyMap<string, Stars>

function Block({ block, stars }: { block: SupplyBlock; stars: StarMap }) {
  const levels = MAIN_LESSONS.filter((l) => l.block === block.id)
  const passed = levels.filter((l) => stars.has(l.id)).length
  const target = levels.find((l) => !stars.has(l.id)) ?? levels[0]
  const state = passed === levels.length ? ' is-lit' : passed > 0 ? ' is-warm' : ''
  return (
    <li>
      <a
        className={`supply-block${state}${block.spare ? ' is-spare' : ''}`}
        href={href.lesson(target.id)}
        aria-label={`${block.name}，${block.role}，点亮 ${passed} / ${levels.length}，打开${target.title}`}
      >
        <strong>{block.name}</strong>
        <span>{block.role}</span>
        <span className="supply-cells">
          {levels.map((l) => (
            <i key={l.id} className={stars.has(l.id) ? 'is-on' : undefined} />
          ))}
        </span>
      </a>
    </li>
  )
}

/** Block diagram only: it shows what each part does, not how to wire it. */
export function SupplyMap({ stars }: { stars: StarMap }) {
  const plan = planAt(usePower())
  const all = supplyAt(plan)
  const zone = (name: SupplyBlock['zone']) =>
    all.filter((b) => b.zone === name).map((b) => <Block key={b.id} block={b} stars={stars} />)
  const { modules } = plan
  const stack = modules > 1 ? ` is-stack-${modules}` : ''
  return (
    <section className="supply" aria-labelledby="supply-title">
      <header className="supply-head">
        <h2 id="supply-title">{powerText(plan.watts)} 开关电源</h2>
        <p>
          通过一关，点亮一格。换个功率，点亮的格子和星星都还在。
          {modules > 1 ? ` 下面画的是其中一台，一共 ${modules} 台一样的。` : ''}
        </p>
      </header>
      <div className="supply-chain">
        <span className="supply-end">
          {plan.mains === 'three' ? '三相 380 V' : '220 V'} <br />
          交流
        </span>
        <div className={`supply-zone supply-zone--high${stack}`}>
          <p>市电和高压一侧</p>
          <ul>{zone('high')}</ul>
        </div>
        <span className="supply-gap" aria-hidden="true">
          绝缘
        </span>
        <div className={`supply-zone${stack}`}>
          <p>输出一侧</p>
          <ul>{zone('low')}</ul>
        </div>
        <span className="supply-end">
          {VOUT} V <br />
          {powerText(plan.watts)}
        </span>
      </div>
      <ul className="supply-support">{zone('support')}</ul>
      <p className="supply-danger">功率再小，里面也有市电和约 400 V 的母线，碰到可能致命。断电以后，母线里仍可能有高压。</p>
    </section>
  )
}
