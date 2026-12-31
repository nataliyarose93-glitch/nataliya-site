import { Face, mixHex, Smoke, type Mood } from '../how-smps-works/art'
import { hillNote, type Layout } from './layout'
import { DESIGN_MM, REQUIRED_MM, type Coil } from './physics'
import { NAMES, ROOM_MM } from './tasks'

type Props = {
  L: Layout
  coil: Coil
  /** Core loss in W. */
  core: number
  paper: number
  gap: number
  mood: Mood
  /** Flux in the core at this moment, over what it can hold. */
  flux: number
  /** Load current at this moment, over its peak. The hill follows it. */
  current: number
  /** Nothing about heat and field is known yet. */
  hidden?: boolean
  /** Another winding, whose hill is drawn as a dashed line. */
  old?: Coil
  /** 400 V jumps across insulation that is too thin. */
  spark?: boolean
  smoke?: 'core' | 'copper' | 'gap'
}

/** One half of a core in section, with its winding to scale across the window. */
export function Section({ L, coil, core, paper, gap, mood, flux, current, hidden, old, spark, smoke }: Props) {
  const x = (m: number) => L.left + m * L.scale
  const mid = (L.inside + L.end) / 2
  const thin = paper < DESIGN_MM - 1e-9
  const tooThick = coil.depth * 1000 > ROOM_MM + 1e-9
  const hole = Math.min(L.end - L.inside - 24, Math.max(2, gap * (L.small ? 9 : 14)))
  const hottest = coil.slices.reduce((a, b) => (b.watts > a.watts ? b : a))
  const breach = coil.papers.find((p) => p.safe)
  const beside = coil.slices[0].layer === 's'
  const reach = (hole + 8) * 0.8
  const seen = { p: 0, s: 0 }
  const face = (L.left + L.right) / 2
  return (
    <g>
      <path className="sand-core" style={{ fill: mixHex([190, 203, 219], [255, 160, 40], hidden ? 0 : (core - 4) / 26) }}
        d={`M${L.left - L.leg} ${L.top + 10}q0 -10 10 -10H${L.right + L.leg - 10}q10 0 10 10V${L.foot}H${L.left - L.leg}ZM${L.left} ${L.inside}V${L.end}H${L.right}V${L.inside}Z`} />
      <g className="sand-flux" opacity={Math.min(1, Math.abs(flux))}>
        {[0.3, 0.7].map((k) => {
          const [l, t, r, f] = [L.left - L.leg * k, L.inside - 12 * k - 2, L.right + L.leg * k, L.end + (L.foot - L.end) * k]
          return <path key={k} d={`M${l} ${t}H${r}V${f}H${l}Z`} />
        })}
        <path className="sand-tip" d={`M${L.right + L.leg / 2 - 7} ${mid - Math.sign(flux) * 5}h14l-7 ${Math.sign(flux) * 11}z`} />
      </g>
      <rect className="sand-gap" x={L.left - L.leg - 2} y={mid - hole / 2} width={L.leg + 2} height={hole} />
      {L.low ? null : <g className="sand-face"><Face mood={mood} x={face} y={L.top + 21} /></g>}
      <text className={`sand-read${thin ? ' is-bad' : ''}`} x={L.left - L.leg + 9} y={L.read}>{`绝缘 ${paper.toFixed(1)}，至少 ${REQUIRED_MM} mm`}</text>
      <text className={`sand-read${tooThick ? ' is-bad' : ''}`} x={L.right + L.leg - 9} y={L.read} textAnchor="end">
        {`厚 ${(coil.depth * 1000).toFixed(1)}，最多 ${ROOM_MM} mm`}
      </text>

      {coil.papers.map((p, i) =>
        p.safe ? (
          <rect key={i} className={`sand-paper${thin ? ' is-thin' : ''}`} x={x(p.from)} y={L.inside + 2} width={(p.to - p.from) * L.scale} height={L.end - L.inside - 4} />
        ) : null,
      )}
      {coil.slices.map((s, i) => {
        const w = (s.to - s.from) * L.scale
        const h = L.end - L.inside - 2 * L.bare
        const over = s.to * 1000 > ROOM_MM + 1e-9
        return (
          <g key={`${s.layer}${seen[s.layer]++}`} className="sand-slice" style={{ transform: `translate(${x(s.from)}px, ${L.inside + L.bare}px)` }}>
            <rect className={`sand-metal is-${s.layer}`} width={w} height={h} rx={s.layer === 'p' ? 4 : 1.5} />
            {s.layer === 'p' ? <path className="sand-turns" d={Array.from({ length: 7 }, (_, i) => `M1.5 ${(h * (i + 1)) / 8}h${w - 3}`).join('')} /> : null}
            <rect className="sand-hot" width={w} height={h} rx={s.layer === 'p' ? 4 : 1.5} opacity={hidden ? 0 : Math.min(0.92, Math.max(0, s.watts - 0.4) / 7)} />
            {beside && i === 0 ? <rect className="sand-burn" y={h / 2 - hole / 2 - 7} width={w} height={hole + 14} rx="3" /> : null}
            {over ? <rect className="sand-over" x="1" y="1" width={w - 2} height={h - 2} rx="3" /> : null}
            {w > 22 ? <text className={`sand-name is-${s.layer}`} x={w / 2} y={h / 2 + 5} textAnchor="middle">{NAMES[s.layer]}</text> : null}
          </g>
        )
      })}
      <path className={`sand-fringe${beside ? ' is-bad' : ''}`} d={[0.9, 1.7].map((k) => `M${L.left} ${mid - (hole / 2) * k}q${reach * k} ${(hole / 2) * k} 0 ${hole * k}`).join('')} />
      {spark && breach ? <Bolt x={x((breach.from + breach.to) / 2)} y={mid} size={L.low ? 0.65 : 1} /> : null}
      {smoke === 'gap' ? <Smoke x={x((coil.slices[0].from + coil.slices[0].to) / 2)} y={mid - hole / 2 - 6} /> : null}
      {smoke === 'copper' ? <Smoke x={x((hottest.from + hottest.to) / 2)} y={L.inside + 26} /> : null}
      {smoke === 'core' ? <Smoke x={face + 46} y={L.top + 34} /> : null}
      {L.hill ? <Hill L={L} coil={hidden ? undefined : coil} old={old} current={current} x={x} /> : null}
    </g>
  )
}

const Bolt = ({ x, y, size }: { x: number; y: number; size: number }) => (
  <path className="sand-bolt" transform={`translate(${x} ${y}) scale(${size})`} d="M-26 -34l22 24 -9 5 34 34 -15 -30 10 -5z" />
)

const HIGHEST = 4

/**
 * Field strength across the window. It climbs through each primary layer and falls through each foil. The
 * outline is the moment of the largest load current, and the filled part is now.
 */
function Hill({ L, coil, old, current, x }: { L: Layout; coil?: Coil; old?: Coil; current: number; x: (m: number) => number }) {
  const y = (field: number) => L.base - (Math.abs(field) / HIGHEST) * (L.base - L.peak)
  const line = (of: Coil, share = 1) =>
    `M${x(0)} ${L.base}L${of.slices.flatMap((s) => [[s.from, s.before], [s.to, s.after]]).map(([at, field]) => `${x(at).toFixed(1)} ${y(field * share).toFixed(1)}`).join('L')}L${x(of.depth)} ${L.base}`
  return (
    <g>
      {Array.from({ length: HIGHEST }, (_, i) => i + 1).map((n) => (
        <g key={n}>
          <path className="sand-level" d={`M${L.left - 4} ${y(n)}H${L.right}`} />
          <text className="sand-count" x={L.left - L.leg} y={y(n) + 4}>{n}{L.small ? '' : ' 层'}</text>
        </g>
      ))}
      {old ? <path className="sand-old" d={line(old)} /> : null}
      {coil ? <path className="sand-hill" d={`${line(coil, Math.abs(current))}Z`} /> : null}
      {coil ? <path className="sand-edge" d={line(coil)} /> : null}
      <path className="sand-ground" d={`M${L.left - L.leg} ${L.base}H${L.right + L.leg}`} />
      {L.low ? null : <text className="sand-note" x={L.left - L.leg} y={L.foot + 19}>{hillNote(!coil)}</text>}
    </g>
  )
}
