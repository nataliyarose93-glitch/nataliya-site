/** Drawings for level 12. The board is drawn in mm inside a scaled group; the scene around it in pixels. */
import type { Fixed, Piece } from './boards'
import { outline, slotShape, type Slot } from './physics'

const INK = '#13233c'
const HOT = '#d92d3a'
const SAFE = '#2f6fe0'

/** Copper that the mains has reached turns red, whichever side it belongs to. */
export function Area({ fixed, live, text }: { fixed: Fixed; live: boolean; text: number }) {
  const [x, y, w, h] = fixed.rect
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="0.3" fill={fixed.side === 'hot' || live ? HOT : SAFE} />
      {fixed.label ? (
        <text x={x + w / 2} y={y + Math.min(h / 2, 3) + text * 0.35} fontSize={text} fontWeight="700" textAnchor="middle" fill="#ffffff">
          {fixed.label}
        </text>
      ) : null}
    </g>
  )
}

function Body({ piece }: { piece: Piece }) {
  const [w, h] = piece.body
  switch (piece.art) {
    case 'plug':
      return (
        <>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="0.8" fill="#ffffff" stroke={INK} strokeWidth="0.22" />
          <rect x={w / 2 - 1.3} y={-h / 2 + 0.8} width="1.3" height={h - 1.6} rx="0.3" fill="#c6d0dc" stroke={INK} strokeWidth="0.18" />
        </>
      )
    case 'probe':
      return <circle r={w / 2} fill="#ffffff" stroke={INK} strokeWidth="0.22" />
    case 'screw':
      return <circle r={w / 2} fill="#e4eaf1" stroke={INK} strokeWidth="0.18" strokeDasharray="0.5 0.35" />
    case 'chip':
      return <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="0.5" fill="#33445f" stroke={INK} strokeWidth="0.22" />
    case 'opto':
      return <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="0.5" fill="#33445f" fillOpacity="0.88" stroke={INK} strokeWidth="0.22" />
    default:
      return null
  }
}

/** Around its own middle. */
export function Part({ piece, live, text }: { piece: Piece; live: boolean; text: number }) {
  const metal = piece.side === 'hot' || (live && piece.side === 'safe') ? HOT : piece.side === 'safe' ? SAFE : '#8fa0b5'
  return (
    <g>
      <Body piece={piece} />
      {piece.art === 'screw' ? (
        <>
          <circle r="1.95" fill={metal} stroke={INK} strokeWidth="0.2" />
          <path d="M-1.1 0H1.1M0 -1.1V1.1" stroke={INK} strokeWidth="0.4" strokeLinecap="round" />
        </>
      ) : (
        piece.pads.map(([x, y, w, h]) => <rect key={`${x} ${y}`} x={x} y={y} width={w} height={h} rx="0.25" fill={metal} stroke={INK} strokeWidth="0.12" />)
      )}
      {piece.art === 'probe' ? <path d="M0 -0.7V0.3M0 0.7V0.71" stroke="#ffffff" strokeWidth="0.45" strokeLinecap="round" /> : null}
      {piece.name ? (
        <text className="ss-name" y={piece.art === 'opto' ? text * 0.35 : piece.body[1] / 2 + text * 1.2} fontSize={text} textAnchor="middle" data-inside={piece.art === 'opto' || undefined}>
          {piece.name}
        </text>
      ) : null}
    </g>
  )
}

export const Hole = ({ slot, bad }: { slot: Slot; bad: boolean }) => (
  <path className={`ss-hole${bad ? ' is-bad' : ''}`} d={outline(slotShape(slot))} />
)

/** Faces right. Drawn in pixels, like the spark. */
export function Ant({ step, tired }: { step: number; tired: boolean }) {
  const swing = tired ? 0 : Math.sin(step * 9) * 3
  return (
    <g stroke={INK} strokeWidth="1.8" strokeLinecap="round" fill="#7a3b12">
      {[-5, 0, 5].map((x, i) => {
        const s = i % 2 ? -swing : swing
        return <path key={x} d={`M${x} 0L${x + s - 2} -9M${x} 0L${x - s - 2} 9`} fill="none" />
      })}
      <path d="M12 -2q5 -2 6 -6M12 2q5 2 6 6" fill="none" />
      <ellipse cx="-8.5" rx="7" ry="5.4" />
      <circle r="3.8" />
      <circle cx="8.5" r="5" />
      <circle cx="10.4" cy="-1.9" r="1.1" fill="#ffffff" stroke="none" />
      <circle cx="10.4" cy="1.9" r="1.1" fill="#ffffff" stroke="none" />
    </g>
  )
}

export function Spark({ time, tired }: { time: number; tired: boolean }) {
  const size = tired ? 0.7 : 1 + Math.sin(time * 30) * 0.12
  const star = Array.from({ length: 16 }, (_, i) => {
    const r = i % 2 ? 7 : 14
    return `${(Math.cos((i * Math.PI) / 8) * r).toFixed(1)} ${(Math.sin((i * Math.PI) / 8) * r).toFixed(1)}`
  })
  return (
    <g transform={`scale(${size}) rotate(${tired ? 0 : time * 200})`}>
      <path d={`M${star.join('L')}Z`} fill="#ffc62e" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" opacity={tired ? 0.8 : 1} />
      <g transform={`rotate(${tired ? 0 : -time * 200})`} fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round">
        <path d={tired ? 'M-4 -1h2.6M1.4 -1h2.6M-2 3.4q2 -1.6 4 0' : 'M-2.8 -1.6v1M2.8 -1.6v1M-2.6 2q2.6 2.6 5.2 0'} />
      </g>
    </g>
  )
}

/** The wall socket that feeds the red side. */
export const Wall = ({ x, y, to }: { x: number; y: number; to: number }) => (
  <g strokeLinecap="round" strokeLinejoin="round">
    <path d={`M${x + 18} ${y}C${x + 60} ${y} ${to - 46} ${y + 46} ${to} ${y + 46}`} fill="none" stroke={HOT} strokeWidth="6" />
    <rect x={x - 30} y={y - 32} width="60" height="64" rx="10" fill="#ffffff" stroke={INK} strokeWidth="2.6" />
    <path d={`M${x - 11} ${y - 14}v11M${x + 11} ${y - 14}v11M${x} ${y + 7}v10`} fill="none" stroke={INK} strokeWidth="4.5" />
  </g>
)

/** Somebody whose hands are on the 48 V side. */
export function Person({ x, y, from, mood }: { x: number; y: number; from: number; mood: 'calm' | 'happy' | 'back' }) {
  const away = mood === 'back' ? 14 : 0
  return (
    <g strokeLinecap="round" strokeLinejoin="round" stroke={INK} strokeWidth="2.6">
      <path d={`M${from} ${y + 46}H${x - 34}`} fill="none" stroke={mood === 'back' ? HOT : SAFE} strokeWidth="6" />
      <rect x={x - 46} y={y + 32} width="22" height="28" rx="5" fill="#ffffff" />
      <g transform={`translate(${x + away} ${y})`}>
        <path d="M-17 74v-34q0 -14 17 -14t17 14v34z" fill="var(--g-fill)" />
        <path d={mood === 'back' ? 'M-13 40l-8 -22M13 40l12 -20' : 'M-13 42l-12 4M14 42l6 14'} fill="none" strokeWidth="7" />
        <circle cy="6" r="19" fill="#ffe0c2" />
        <path d="M-20 4c-2 -28 42 -28 40 0c-10 -1 -16 -5 -19 -10c-4 6 -12 9 -21 10z" fill={INK} />
        <path d={mood === 'happy' ? 'M-10 10q3 -4 6 0M4 10q3 -4 6 0M-5 16q5 5 10 0' : mood === 'back' ? 'M-7 8v2M7 8v2M-3 18q3 -4 6 0' : 'M-7 8v2M7 8v2M-4 17q4 3 8 0'} fill="none" />
      </g>
    </g>
  )
}

export const Peaks = ({ width, height }: { width: number; height: number }) => {
  const n = Math.ceil(width / 150)
  return (
    <g>
      {Array.from({ length: n + 1 }, (_, i) => {
        const x = i * 150 - 20
        const top = i % 2 ? 6 : 24
        return (
          <g key={i}>
            <path d={`M${x - 110} ${height}L${x} ${top}L${x + 110} ${height}Z`} fill="var(--g-fill)" opacity="0.35" />
            <path d={`M${x - 14} ${top + 30}L${x} ${top}L${x + 14} ${top + 30}l-7 -5l-7 6l-7 -6z`} fill="#ffffff" stroke="var(--g-fill)" strokeWidth="1.5" />
          </g>
        )
      })}
    </g>
  )
}
