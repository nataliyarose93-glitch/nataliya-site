import { Face, mixHex, Smoke, type Mood } from '../how-smps-works/art'
import type { Layout } from './layout'
import { DESIGN_MM, type Coil } from './physics'
import { NAMES, ROOM_MM } from './tasks'

type Props = {
  L: Layout
  coil: Coil
  /** Core loss in W. */
  core: number
  paper: number
  gap: number
  mood: Mood
  /** 400 V jumps across insulation that is too thin. */
  spark?: boolean
  smoke?: 'core' | 'copper' | 'gap'
}

/** One half of a core in section, with its winding to scale across the window. */
export function Section({ L, coil, core, paper, gap, mood, spark, smoke }: Props) {
  const x = (m: number) => L.left + m * L.scale
  const mid = (L.inside + L.end) / 2
  const turns = coil.slices.length / 2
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
      <path className="sand-core" style={{ fill: mixHex([190, 203, 219], [255, 160, 40], (core - 4) / 26) }}
        d={`M${L.left - L.leg} ${L.top + 10}q0 -10 10 -10H${L.right + L.leg - 10}q10 0 10 10V${L.foot}H${L.left - L.leg}ZM${L.left} ${L.inside}V${L.end}H${L.right}V${L.inside}Z`} />
      <rect className="sand-gap" x={L.left - L.leg - 2} y={mid - hole / 2} width={L.leg + 2} height={hole} />
      <g className="sand-face"><Face mood={mood} x={face} y={L.top + (L.small ? 19 : 24)} /></g>
      <text className={`sand-read${thin ? ' is-bad' : ''}`} x={L.left - L.leg + 12} y={L.top + 29}>{`绝缘 ${paper.toFixed(1)} mm`}</text>
      <text className={`sand-read${tooThick ? ' is-bad' : ''}`} x={L.right + L.leg - 12} y={L.top + 29} textAnchor="end">
        {L.small ? `厚 ${(coil.depth * 1000).toFixed(1)}/${ROOM_MM}` : `绕组厚 ${(coil.depth * 1000).toFixed(1)} mm，最多 ${ROOM_MM} mm`}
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
            <rect className="sand-hot" width={w} height={h} rx={s.layer === 'p' ? 4 : 1.5} opacity={Math.min(0.92, Math.max(0, s.watts - 0.4) / 7)} />
            {beside && i === 0 ? <rect className="sand-burn" y={h / 2 - hole / 2 - 7} width={w} height={hole + 14} rx="3" /> : null}
            {over ? <rect className="sand-over" x="1" y="1" width={w - 2} height={h - 2} rx="3" /> : null}
            {w > 22 ? <text className={`sand-name is-${s.layer}`} x={w / 2} y={h / 2 + 5} textAnchor="middle">{NAMES[s.layer]}</text> : null}
          </g>
        )
      })}
      <path className={`sand-fringe${beside ? ' is-bad' : ''}`} d={[0.9, 1.7].map((k) => `M${L.left} ${mid - (hole / 2) * k}q${reach * k} ${(hole / 2) * k} 0 ${hole * k}`).join('')} />
      {spark && breach ? <Bolt x={x((breach.from + breach.to) / 2)} y={mid} /> : null}
      {smoke === 'gap' ? <Smoke x={x((coil.slices[0].from + coil.slices[0].to) / 2)} y={mid - hole / 2 - 6} /> : null}
      {smoke === 'copper' ? <Smoke x={x((hottest.from + hottest.to) / 2)} y={L.inside + 26} /> : null}
      {smoke === 'core' ? <Smoke x={face + 46} y={L.top + 34} /> : null}
      <Field L={L} coil={coil} turns={turns} x={x} />
    </g>
  )
}

const Bolt = ({ x, y }: { x: number; y: number }) => (
  <path className="sand-bolt" d={`M${x - 26} ${y - 34}l22 24 -9 5 34 34 -15 -30 10 -5z`} />
)

/** Field strength across the window. It climbs through each primary layer and falls through each foil. */
function Field({ L, coil, turns, x }: { L: Layout; coil: Coil; turns: number; x: (m: number) => number }) {
  const y = (field: number) => L.base - (Math.abs(field) / Math.max(4, turns)) * (L.base - L.peak)
  const line = coil.slices.flatMap((s) => [`${x(s.from).toFixed(1)} ${y(s.before).toFixed(1)}`, `${x(s.to).toFixed(1)} ${y(s.after).toFixed(1)}`])
  return (
    <g>
      <path className="sand-hill" d={`M${x(0)} ${L.base}L${line.join('L')}L${x(coil.depth)} ${L.base}Z`} />
      <path className="sand-ground" d={`M${L.left - L.leg} ${L.base}H${L.right + L.leg}`} />
      <text className="sand-note" x={L.left - L.leg} y={L.foot + 18}>{L.small ? '挤在绕组里的磁场' : '挤在绕组里的磁场：山越高，旁边的铜越烫'}</text>
    </g>
  )
}
