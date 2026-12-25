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

export function ArtDoublePulse({ className }: ArtProps) {
  return frame(
    <>
      <path
        d="M12 34 H36 V16 H52 V34 H78 V16 H110 V34 H148"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M12 58 H36 L40 78 H50 L52 58 H78 L82 78 H108 L110 58 H148"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        opacity="0.7"
      />
      <path
        d="M12 86 H36 L52 72 H78 L110 52 L114 86 H148"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        opacity="0.55"
      />
    </>,
    className,
  )
}

export function ArtGateDrive({ className }: ArtProps) {
  return frame(
    <>
      <rect
        x="18"
        y="28"
        width="36"
        height="40"
        rx="2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <text x="26" y="52" fontSize="9" fill="currentColor">
        DRV
      </text>
      <path d="M54 48 H78 M78 28 V68 M78 48 H98" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M98 40 h18 v16 H98"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path d="M107 56 v14 M100 70 h14" stroke="currentColor" strokeWidth="1.3" />
      <path
        d="M122 32 H148 V20 H132 V44 H148"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        opacity="0.75"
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

export function ArtSwitchingSpike({ className }: ArtProps) {
  return frame(
    <>
      <path
        d="M12 60 H50 L56 22 L62 70 L68 48 L74 60 H148"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M56 22 L60 34 L64 26 L68 38"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        opacity="0.55"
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

export function ArtThermal({ className }: ArtProps) {
  return frame(
    <>
      <path
        d="M70 18c-8 10-8 18 0 28 8-10 8-18 0-28z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M70 46 v22 a10 10 0 1 0 0 0.1"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M100 70 C110 50 124 46 136 30"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        opacity="0.7"
      />
    </>,
    className,
  )
}

export function ArtDynamic({ className }: ArtProps) {
  return frame(
    <>
      <path
        d="M12 36 H50 V60 H100 V36 H148"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        opacity="0.45"
      />
      <path
        d="M12 40 H50 L58 70 L70 28 L82 52 L92 40 H148"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </>,
    className,
  )
}

export function ArtOcp({ className }: ArtProps) {
  return frame(
    <>
      <path
        d="M12 70 L70 70 L90 28 H148"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M90 28 V70"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeDasharray="3 3"
        opacity="0.5"
      />
      <path d="M100 48 h20 M112 40 v16" stroke="currentColor" strokeWidth="1.4" />
    </>,
    className,
  )
}

export function ArtHipot({ className }: ArtProps) {
  return frame(
    <>
      <rect
        x="28"
        y="24"
        width="40"
        height="48"
        rx="2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path d="M48 32 v32" stroke="currentColor" strokeWidth="1.3" />
      <path
        d="M68 48 H92"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeDasharray="4 3"
      />
      <rect
        x="92"
        y="30"
        width="40"
        height="36"
        rx="2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M108 40 l6 8 6-12 6 10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        opacity="0.75"
      />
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
