import { useState, type ReactNode } from 'react'
import { lessonCode, MAIN_LESSONS } from '../data/course'
import { ampsText, gistOf, heatText, mainsNote, VOUT, type Mains, type Plan } from '../data/power'
import { supplyAt, type SupplyBlock } from '../data/supply'
import { hasGame } from '../levels'
import type { Stars } from '../levels/types'
import { href } from '../lib/route'
import { Fold } from './Fold'
import { StarRow } from './LevelMarks'
import { BlockArt, MainsArt, OutputArt } from './supplyArt'

type StarMap = ReadonlyMap<string, Stars>

const MAINS_NAME: Record<Mains, string> = {
  socket10: '10 A 插座',
  socket16: '16 A 插座',
  dedicated: '专用回路',
  three: '三相电',
}
const COUNT = { 1: '一', 2: '两', 3: '三' }

const levelsOf = (block: SupplyBlock) => MAIN_LESSONS.filter((l) => l.block === block.id)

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
function looksOf({ id }: SupplyBlock, { modules, phases, switches, topology, diodes }: Plan) {
  if (id === 'pfc') return `${modules} ${phases}`
  if (id === 'bridge' || id === 'aux') return `${modules} ${switches} ${topology}`
  if (id === 'rectifier') return `${modules} ${diodes} ${topology === 'flyback'}`
  return `${modules}`
}

/** What a part does, and the levels about it. */
function PartInfo({ block, stars }: { block: SupplyBlock; stars: StarMap }) {
  return (
    <>
      <h3>{block.name}</h3>
      <p>{block.does}</p>
      <ul className="part-levels">
        {levelsOf(block).map((l) => (
          <li key={l.id}>
            <a href={href.lesson(l.id)}>
              <small>{lessonCode(l)}</small>
              <span>{l.title}</span>
              {hasGame(l.id) ? <StarRow stars={stars.get(l.id) ?? 0} /> : <small>制作中</small>}
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}

type MapProps = {
  plan: Plan | null
  shown: boolean
  stars: StarMap
  /** The danger note. It stays between the drawing and the talk, so opening a part never pushes it away. */
  children: ReactNode
}

/** The supply the visitor picked: what is inside, and how many. Tapping a part opens it. Not how to wire it. */
export function SupplyMap({ plan, shown, stars, children }: MapProps) {
  const [openPart, setOpenPart] = useState<string>()
  if (!shown && openPart) setOpenPart(undefined)
  const chain = plan ? supplyAt(plan).filter((b) => b.zone !== 'support') : []
  const part = chain.find((b) => b.id === openPart)
  const close = () => setOpenPart(undefined)
  return (
    <div onKeyDown={(e) => (e.key === 'Escape' ? close() : undefined)}>
      <Fold open={shown}>
        {plan ? (
          <Drawing
            plan={plan}
            chain={chain}
            part={part}
            stars={stars}
            onPart={(b) => setOpenPart(b === part ? undefined : b.id)}
          />
        ) : null}
      </Fold>
      {children}
      <Fold open={shown}>
        <div id="supply-say" className="supply-say" aria-live="polite">
          {part ? (
            <div key={part.id} className="supply-part">
              <PartInfo block={part} stars={stars} />
              <button type="button" className="quiet-btn" onClick={close}>
                看整体
              </button>
            </div>
          ) : plan ? (
            <p>{gistOf(plan)}</p>
          ) : null}
        </div>
        {/* The mains current never stands without its warning. */}
        {plan ? (
          <p className="power-line">
            <span>
              {plan.mains === 'three' ? '市电每根相线' : '市电'} <b>{ampsText(plan.inputAmps)}</b>，{mainsNote(plan)}。
            </span>
            <span>
              发热约 <b>{heatText(plan.heat)}</b>，{plan.fan ? '用风扇吹' : '靠外壳散热'}。
            </span>
          </p>
        ) : null}
      </Fold>
    </div>
  )
}

type DrawingProps = {
  plan: Plan
  chain: SupplyBlock[]
  part?: SupplyBlock
  stars: StarMap
  onPart: (block: SupplyBlock) => void
}

function Drawing({ plan, chain, part, stars, onPart }: DrawingProps) {
  return (
    <div className={`supply${part ? ' has-part' : ''}`}>
      <div className="supply-zones" aria-hidden="true">
        <span>市电和高压一侧</span>
        {plan.modules > 1 ? <b>{COUNT[plan.modules]}台一样的</b> : null}
        <span>输出一侧</span>
      </div>
      <div className="supply-chain">
        <div className="supply-end">
          <Flash what={plan.mains}>
            <MainsArt plan={plan} />
          </Flash>
          <strong>{MAINS_NAME[plan.mains]}</strong>
          <span>{plan.mains === 'three' ? '每台 220 V' : '220 V'}</span>
        </div>
        <ol>
          {/* Keyed by place: the flyback takes the bridge's column, and should flash as a change there. */}
          {chain.map((block, i) => {
            const levels = levelsOf(block)
            const passed = levels.filter((l) => stars.has(l.id)).length
            return (
              <li key={i}>
                <button
                  type="button"
                  className="supply-block"
                  aria-expanded={block === part}
                  aria-controls="supply-say"
                  aria-label={`${block.name}，${block.role}，过关 ${passed} / ${levels.length}`}
                  onClick={() => onPart(block)}
                >
                  <Flash what={looksOf(block, plan)}>
                    <BlockArt id={block.id} plan={plan} />
                  </Flash>
                  <strong>{block.name}</strong>
                  <span>{block.role}</span>
                  {passed > 0 ? (
                    <span className="supply-cells">
                      {levels.map((l) => (
                        <i key={l.id} className={stars.has(l.id) ? 'is-on' : undefined} />
                      ))}
                    </span>
                  ) : null}
                </button>
              </li>
            )
          })}
        </ol>
        <div className="supply-end">
          <Flash what={`${plan.modules}`}>
            <OutputArt plan={plan} />
          </Flash>
          <strong>{VOUT} V</strong>
          <span>{ampsText(plan.outputAmps)}</span>
        </div>
      </div>
      <p className="supply-note">
        红线是相线和高压，灰线是零线（也不能碰），蓝线是输出。真电线的颜色不一样，别照着认。
      </p>
    </div>
  )
}

/** Everything around the power path: not in the drawing, but with levels of its own. */
export function SupplyExtras({ plan, stars }: { plan: Plan; stars: StarMap }) {
  return (
    <ul className="supply-extras">
      {supplyAt(plan)
        .filter((b) => b.zone === 'support')
        .map((b) => (
          <li key={b.id}>
            <PartInfo block={b} stars={stars} />
          </li>
        ))}
    </ul>
  )
}
