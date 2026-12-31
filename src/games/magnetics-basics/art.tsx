import type { Cargo } from './level'

const INK = '#13233c'

/** Hangs from its hook at 0 0. */
export function Load({ cargo }: { cargo: Cargo }) {
  if (cargo === 'melon')
    return (
      <g stroke={INK} strokeWidth="2.5">
        <ellipse cy="23" rx="31" ry="23" fill="#3fae5a" />
        <path d="M-14 4q-10 19 0 38M0 0v46M14 4q10 19 0 38" fill="none" stroke="#1f6f3a" strokeWidth="4" />
      </g>
    )
  if (cargo === 'piano')
    return (
      <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
        <path d="M-36 0h72v20h-10v34h-62z" fill="#8a5a34" />
        <path d="M-40 20h70v11h-70z" fill="#fff" />
        <path d="M-30 20v7m10 -7v7m10 -7v7m10 -7v7m10 -7v7m10 -7v7" strokeWidth="4" />
        <path d="M-32 54v5M22 54v5" strokeWidth="6" />
      </g>
    )
  if (cargo === 'fridge')
    return (
      <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
        <path d="M-21 60v2M21 60v2" strokeWidth="7" />
        <rect x="-26" y="0" width="52" height="59" rx="5" fill="#e6edf5" />
        <path d="M-26 22h52M-17 8v8M-17 29v14" fill="none" strokeWidth="3.5" />
      </g>
    )
  return (
    <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
      <path d="M-44 44v-20q1 -7 14 -8l12 -16h28l14 16q18 1 20 9v19z" fill="#3b82f6" />
      <path d="M-22 16l8 -11h9v11zM1 5h9l9 11h-18z" fill="#dff1ff" />
      <circle cx="-24" cy="45" r="10" fill="#475569" />
      <circle cx="26" cy="45" r="10" fill="#475569" />
    </g>
  )
}
