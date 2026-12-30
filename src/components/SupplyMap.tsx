import { MAIN_LESSONS } from '../data/course'
import { EXAMPLE } from '../data/example'
import { SUPPLY_BLOCKS, type SupplyBlock } from '../data/supply'
import type { Stars } from '../levels/types'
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
        className={`supply-block${state}`}
        href={href.lesson(target.id)}
        aria-label={`${block.name}，点亮 ${passed} / ${levels.length}，打开${target.title}`}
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

const zone = (name: SupplyBlock['zone']) =>
  (SUPPLY_BLOCKS as readonly SupplyBlock[]).filter((b) => b.zone === name)

/** Block diagram only: it shows what each part does, not how to wire it. */
export function SupplyMap({ stars }: { stars: StarMap }) {
  const blocks = (list: SupplyBlock[]) => list.map((b) => <Block key={b.id} block={b} stars={stars} />)
  return (
    <section className="supply" aria-labelledby="supply-title">
      <header className="supply-head">
        <h2 id="supply-title">{EXAMPLE.name}</h2>
        <p>通过一关，点亮一格。全部点亮，就能送去验收。</p>
      </header>
      <div className="supply-chain">
        <span className="supply-end">
          220 V{' '}
          <br />
          交流
        </span>
        <div className="supply-zone supply-zone--high">
          <p>市电和高压一侧</p>
          <ul>{blocks(zone('high'))}</ul>
        </div>
        <span className="supply-gap" aria-hidden="true">
          绝缘
        </span>
        <div className="supply-zone">
          <p>输出一侧</p>
          <ul>{blocks(zone('low'))}</ul>
        </div>
        <span className="supply-end">
          {EXAMPLE.outputVolts}{' '}
          <br />
          {EXAMPLE.power}
        </span>
      </div>
      <ul className="supply-support">{blocks(zone('support'))}</ul>
    </section>
  )
}
