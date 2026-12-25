import type { ReactNode } from 'react'
import type { TestCard } from '../data/tests'

/** Per-test characteristic illustrations — qualitative only, no numeric values. */

type ArtProps = { className?: string }

function frame(children: ReactNode, className?: string) {
  return (
    <svg
      className={className}
      viewBox="0 0 160 96"
      role="img"
      aria-hidden="true"
    >
      <rect width="160" height="96" rx="2" fill="currentColor" opacity="0.04" />
      {children}
    </svg>
  )
}

/** Double-pulse: Vgs + Vds + IL freewheel (plateau, not drop to zero). */
export function ArtDoublePulse({ className }: ArtProps) {
  return frame(
    <>
      <path
        d="M10 28 H34 V12 H48 V28 H74 V12 H108 V28 H150"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M10 48 H34 L38 68 H46 L48 48 H74 L78 68 H106 L108 48 H150"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        opacity="0.7"
      />
      {/* IL: ramp, freewheel plateau, ramp, freewheel — no zero after 2nd pulse */}
      <path
        d="M10 86 H34 L48 72 H74 L78 74 H74 L108 52 H130 L150 56"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        opacity="0.55"
      />
    </>,
    className,
  )
}

/** Driver → Rg → MOSFET (G/D/S). */
export function ArtGateDrive({ className }: ArtProps) {
  return frame(
    <>
      <rect
        x="10"
        y="30"
        width="32"
        height="36"
        rx="2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <text x="16" y="52" fontSize="8" fill="currentColor">
        DRV
      </text>
      <path d="M42 48 H58" stroke="currentColor" strokeWidth="1.4" />
      {/* Gate resistor */}
      <path
        d="M58 48 l4-6 4 12 4-12 4 12 4-6 H86"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <text x="62" y="28" fontSize="8" fill="currentColor">
        Rg
      </text>
      {/* MOSFET symbol */}
      <path d="M86 30 V66" stroke="currentColor" strokeWidth="1.4" />
      <path d="M86 40 H96 M86 48 H96 M86 56 H96" stroke="currentColor" strokeWidth="1.3" />
      <path d="M96 36 V60" stroke="currentColor" strokeWidth="1.5" />
      <path d="M96 48 H108" stroke="currentColor" strokeWidth="1.3" />
      <path d="M96 36 H108 V24" stroke="currentColor" strokeWidth="1.3" />
      <path d="M96 60 H108 V72" stroke="currentColor" strokeWidth="1.3" />
      <text x="112" y="28" fontSize="8" fill="currentColor">
        D
      </text>
      <text x="112" y="52" fontSize="8" fill="currentColor">
        G
      </text>
      <text x="112" y="76" fontSize="8" fill="currentColor">
        S
      </text>
      <path
        d="M128 28 H150 V18 H136 V40 H150"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        opacity="0.65"
      />
    </>,
    className,
  )
}

export function ArtVoltageRipple({ className }: ArtProps) {
  return frame(
    <>
      <path
        d="M10 48 H30 Q38 28 46 48 Q54 68 62 48 Q70 28 78 48 Q86 68 94 48 Q102 28 110 48 Q118 68 126 48 H150"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M10 48 H150"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.25"
        strokeDasharray="3 3"
      />
    </>,
    className,
  )
}

export function ArtCurrentRipple({ className }: ArtProps) {
  return frame(
    <>
      <path
        d="M12 70 L36 28 L60 70 L84 28 L108 70 L132 28 L148 48"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M12 48 H148"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.25"
        strokeDasharray="3 3"
      />
    </>,
    className,
  )
}

/** One clean overshoot + decaying ringing. */
export function ArtSwitchingSpike({ className }: ArtProps) {
  return frame(
    <>
      <path
        d="M10 58 H48
           L54 18
           L58 42 L62 28 L66 38 L70 32 L74 36 L80 34
           H150"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M10 58 H150"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.2"
        strokeDasharray="3 3"
      />
    </>,
    className,
  )
}

export function ArtEfficiency({ className }: ArtProps) {
  return frame(
    <>
      <path
        d="M24 78 V22 M24 78 H140"
        stroke="currentColor"
        strokeWidth="1.2"
        opacity="0.45"
      />
      <path
        d="M28 70 C48 68 58 40 78 34 C98 28 112 30 136 28"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <circle cx="78" cy="34" r="2.2" fill="currentColor" />
    </>,
    className,
  )
}

/** Device on heatsink + temperature rise curve that settles. */
export function ArtThermal({ className }: ArtProps) {
  return frame(
    <>
      {/* Heatsink fins */}
      <path
        d="M12 70 H58 M14 70 V48 M22 70 V44 M30 70 V48 M38 70 V44 M46 70 V48 M54 70 V50"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      {/* Package on sink */}
      <rect
        x="22"
        y="52"
        width="24"
        height="14"
        rx="1"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <text x="26" y="62" fontSize="7" fill="currentColor">
        DUT
      </text>
      {/* Axes + settling ΔT curve */}
      <path
        d="M72 78 V22 M72 78 H150"
        stroke="currentColor"
        strokeWidth="1.1"
        opacity="0.4"
      />
      <path
        d="M76 72 C90 70 100 40 118 32 C132 26 142 28 148 28"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M118 32 H148"
        stroke="currentColor"
        strokeWidth="1.2"
        opacity="0.45"
        strokeDasharray="3 2"
      />
    </>,
    className,
  )
}

/** Load step: dip+recovery after step-up; overshoot+recovery after step-down. */
export function ArtDynamic({ className }: ArtProps) {
  return frame(
    <>
      {/* Load current steps (reference) */}
      <path
        d="M10 78 H40 V58 H90 V78 H150"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        opacity="0.35"
      />
      {/* Vout: dip on step-up, overshoot on step-down */}
      <path
        d="M10 36 H40
           L46 58 L56 32 L68 40
           H90
           L96 18 L108 42 L120 36
           H150"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M10 36 H150"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.2"
        strokeDasharray="3 3"
      />
    </>,
    className,
  )
}

/** Current rises past threshold, then shuts off. */
export function ArtOcp({ className }: ArtProps) {
  return frame(
    <>
      {/* Threshold */}
      <path
        d="M10 40 H150"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.3"
        strokeDasharray="4 3"
      />
      <text x="118" y="36" fontSize="8" fill="currentColor" opacity="0.7">
        Ith
      </text>
      {/* Current: rise past threshold then abrupt shutoff to zero */}
      <path
        d="M10 78 L70 78 L95 28 L102 28 L102 78 H150"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      {/* Trip mark */}
      <circle cx="95" cy="28" r="2.2" fill="currentColor" />
    </>,
    className,
  )
}

/** Hipot tester across a visible isolation barrier. */
export function ArtHipot({ className }: ArtProps) {
  return frame(
    <>
      {/* Hipot instrument */}
      <rect
        x="8"
        y="28"
        width="40"
        height="44"
        rx="2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <text x="14" y="48" fontSize="7" fill="currentColor">
        HIPOT
      </text>
      <path d="M18 56 H38 M18 62 H32" stroke="currentColor" strokeWidth="1.1" />
      {/* Leads */}
      <path d="M48 42 H62" stroke="currentColor" strokeWidth="1.3" />
      <path d="M48 58 H62" stroke="currentColor" strokeWidth="1.3" />
      {/* Primary */}
      <rect
        x="62"
        y="24"
        width="28"
        height="52"
        rx="1"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <text x="66" y="54" fontSize="7" fill="currentColor">
        初级
      </text>
      {/* Isolation barrier */}
      <path
        d="M96 18 V78"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />
      <path
        d="M100 18 V78"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />
      <text x="90" y="14" fontSize="7" fill="currentColor">
        隔离
      </text>
      {/* Secondary */}
      <rect
        x="108"
        y="24"
        width="28"
        height="52"
        rx="1"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <text x="112" y="54" fontSize="7" fill="currentColor">
        次级
      </text>
      <path d="M136 42 H150 M136 58 H150" stroke="currentColor" strokeWidth="1.2" opacity="0.5" />
    </>,
    className,
  )
}

const ART_MAP: Record<string, (p: ArtProps) => ReactNode> = {
  'double-pulse': ArtDoublePulse,
  'gate-drive': ArtGateDrive,
  'voltage-ripple': ArtVoltageRipple,
  'current-ripple': ArtCurrentRipple,
  'switching-spike': ArtSwitchingSpike,
  efficiency: ArtEfficiency,
  'thermal-rise': ArtThermal,
  'dynamic-response': ArtDynamic,
  ocp: ArtOcp,
  hipot: ArtHipot,
}

export function TestArt({
  test,
  className,
}: {
  test: TestCard
  className?: string
}) {
  const Comp = ART_MAP[test.id] ?? ArtDoublePulse
  return <>{Comp({ className })}</>
}
