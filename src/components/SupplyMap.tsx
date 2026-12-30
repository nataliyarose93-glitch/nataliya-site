import { useState, type ReactNode } from 'react'
import { MAIN_LESSONS } from '../data/course'
import { ampsText, planAt, powerText, VOUT, whyOf, type Mains, type Plan } from '../data/power'
import { supplyAt, type SupplyBlock } from '../data/supply'
import type { Stars } from '../levels/types'
import { usePower } from '../lib/power'
import { href } from '../lib/route'
import { PowerFacts, PowerSources } from './PowerFacts'
import { BlockArt, MainsArt, OutputArt } from './supplyArt'

type StarMap = ReadonlyMap<string, Stars>

const MAINS_NAME: Record<Mains, string> = {
  socket10: '10 A 插座',
  socket16: '16 A 插座',
  dedicated: '专用回路',
  three: '三相电',
}
const COUNT = { 1: '一', 2: '两', 3: '三' }

/** Lights up for a moment when `what` changes, but not when the page opens. */
function Flash({ what, children }: { what: string; children: ReactNode }) {
  const [seen, setSeen] = useState(what)
  const [times, setTimes] = useState(0)
  if (seen !== what) {
    setSeen(what)
    setTimes(times + 1)
  }
  return (
    <span key={times} className={`supply-flash${times > 0 ? ' is-changed' : ''}`}>
      {children}
    </span>
  )
}

/** What a drawing shows, apart from the wire widths, which change all the time. */
function looksOf({ id }: SupplyBlock, plan: Plan | null) {
  if (!plan) return 'none'
  const { modules, phases, switches, topology, diodes } = plan
  if (id === 'pfc') return `${modules} ${phases}`
  if (id === 'bridge' || id === 'aux') return `${modules} ${switches} ${topology}`
  if (id === 'rectifier') return `${modules} ${diodes} ${topology === 'flyback'}`
  return `${modules}`
}

function Block({ block, stars, plan }: { block: SupplyBlock; stars: StarMap; plan: Plan | null }) {
  const levels = MAIN_LESSONS.filter((l) => l.block === block.id)
  const passed = levels.filter((l) => stars.has(l.id)).length
  const target = levels.find((l) => !stars.has(l.id)) ?? levels[0]
  const state = passed === levels.length ? ' is-lit' : passed > 0 ? ' is-warm' : ''
  const main = block.zone !== 'support'
  return (
    <a
      className={`supply-block${main ? ' is-main' : ''}${state}${block.spare ? ' is-spare' : ''}`}
      href={href.lesson(target.id)}
      aria-label={`${block.name}，${block.role}，点亮 ${passed} / ${levels.length}，打开${target.title}`}
    >
      {main ? (
        <Flash what={looksOf(block, plan)}>
          <BlockArt id={block.id} plan={plan} />
        </Flash>
      ) : null}
      <strong>{block.name}</strong>
      <span>{block.role}</span>
      <span className="supply-cells">
        {levels.map((l) => (
          <i key={l.id} className={stars.has(l.id) ? 'is-on' : undefined} />
        ))}
      </span>
    </a>
  )
}

/** The supply the visitor picked: what is inside, how many, and which levels teach it. Not how to wire it. */
export function SupplyMap({ stars }: { stars: StarMap }) {
  const watts = usePower()
  const plan = watts === null ? null : planAt(watts)
  const blocks = supplyAt(plan)
  const list = (main: boolean) =>
    blocks
      .filter((b) => (b.zone !== 'support') === main)
      // By place in the chain: the flyback takes the bridge's column, and should flash as a change there.
      .map((b, i) => (
        <li key={main ? i : b.id}>
          <Block block={b} stars={stars} plan={plan} />
        </li>
      ))
  return (
    <section className={`supply${plan ? '' : ' is-unset'}`} aria-labelledby="supply-title">
      <header className="supply-head">
        <h2 id="supply-title">{plan ? `你选的 ${powerText(plan.watts)} 电源` : '开关电源里有什么'}</h2>
        <p aria-live="polite">
          <Flash what={plan ? whyOf(plan) : ''}>{plan ? whyOf(plan) : '先选一个功率，图会跟着变。'}</Flash>
        </p>
      </header>
      <div className="supply-zones" aria-hidden="true">
        <span>市电和高压一侧</span>
        {plan && plan.modules > 1 ? <b>{COUNT[plan.modules]}台一样的</b> : null}
        <span>输出一侧</span>
      </div>
      <div className="supply-chain">
        <div className="supply-end">
          <Flash what={plan?.mains ?? ''}>
            <MainsArt plan={plan} />
          </Flash>
          <strong>{plan ? MAINS_NAME[plan.mains] : '市电'}</strong>
          <span>{plan?.mains === 'three' ? '每台 220 V' : '220 V'}</span>
        </div>
        <ol>{list(true)}</ol>
        <div className="supply-end">
          <Flash what={`${plan?.modules ?? ''}`}>
            <OutputArt plan={plan} />
          </Flash>
          <strong>{VOUT} V</strong>
          {plan ? <span>{ampsText(plan.outputAmps)}</span> : null}
        </div>
      </div>
      <PowerFacts plan={plan} />
      <ul className="supply-support">{list(false)}</ul>
      <p className="supply-note">
        红线是相线和高压，灰线是零线，蓝线是输出。线越粗，电流越大。过一关，点亮一格；换功率，星星都还在。这是示意图，不是电路图。
      </p>
      <PowerSources plan={plan} />
    </section>
  )
}
