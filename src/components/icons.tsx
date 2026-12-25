import type { ReactNode } from 'react'

type IconProps = { className?: string; title?: string }

function base(
  { className, title }: IconProps,
  paths: ReactNode,
) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
    >
      {title ? <title>{title}</title> : null}
      {paths}
    </svg>
  )
}

export function IconProbe(p: IconProps) {
  return base(
    p,
    <>
      <path d="M4 20 L10 10 L14 14 L20 4" />
      <circle cx="20" cy="4" r="1.4" fill="currentColor" stroke="none" />
    </>,
  )
}

export function IconSource(p: IconProps) {
  return base(
    p,
    <>
      <rect x="5" y="4" width="14" height="16" rx="1.5" />
      <path d="M9 9h6M9 13h6M9 17h4" />
    </>,
  )
}

export function IconScope(p: IconProps) {
  return base(
    p,
    <>
      <rect x="3" y="5" width="18" height="14" rx="1.5" />
      <path d="M6 14 L9 10 L12 15 L15 8 L18 12" />
    </>,
  )
}

export function IconInductor(p: IconProps) {
  return base(
    p,
    <path d="M3 12c2 0 2-4 4-4s2 4 4 4 2-4 4-4 2 4 4 4" />,
  )
}

export function IconLoad(p: IconProps) {
  return base(
    p,
    <>
      <path d="M6 6v12M18 6v12" />
      <path d="M6 8h12M6 12h12M6 16h12" />
    </>,
  )
}

export function IconShield(p: IconProps) {
  return base(
    p,
    <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" />,
  )
}

export function IconThermo(p: IconProps) {
  return base(
    p,
    <>
      <path d="M10 14.5V5a2 2 0 114 0v9.5a3.5 3.5 0 11-4 0z" />
      <path d="M12 17.5v-6" />
    </>,
  )
}

export function IconWarn(p: IconProps) {
  return base(
    p,
    <>
      <path d="M12 4 L21 19 H3 Z" />
      <path d="M12 10v4M12 16.5v.5" />
    </>,
  )
}

export function IconBolt(p: IconProps) {
  return base(p, <path d="M13 3 L6 13h5l-1 8 8-11h-5l0-7z" />)
}

export function IconChip(p: IconProps) {
  return base(
    p,
    <>
      <rect x="7" y="7" width="10" height="10" rx="1" />
      <path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" />
    </>,
  )
}

export function IconList(p: IconProps) {
  return base(
    p,
    <>
      <path d="M8 7h12M8 12h12M8 17h12" />
      <circle cx="4" cy="7" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="17" r="1" fill="currentColor" stroke="none" />
    </>,
  )
}

export function IconFlow(p: IconProps) {
  return base(
    p,
    <>
      <rect x="3" y="4" width="10" height="5" rx="1" />
      <rect x="11" y="15" width="10" height="5" rx="1" />
      <path d="M8 9v3h8v3" />
    </>,
  )
}

export function IconMeter(p: IconProps) {
  return base(
    p,
    <>
      <path d="M4 16a8 8 0 0116 0" />
      <path d="M12 16 L16 9" />
      <circle cx="12" cy="16" r="1.4" fill="currentColor" stroke="none" />
    </>,
  )
}

export function IconGear(p: IconProps) {
  return base(
    p,
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2.5M12 18.5V21M4.9 6.5l1.8 1.8M17.3 15.7l1.8 1.8M3 12h2.5M18.5 12H21M4.9 17.5l1.8-1.8M17.3 8.3l1.8-1.8" />
    </>,
  )
}

export function IconCross(p: IconProps) {
  return base(
    p,
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M9 9l6 6M15 9l-6 6" />
    </>,
  )
}

export function iconForEquipment(label: string) {
  if (/示波|探头|同轴/.test(label)) return IconScope
  if (/电源|直流源|功率计|分析仪|耐压|绝缘/.test(label)) return IconSource
  if (/电流|分流|电感/.test(label)) return IconInductor
  if (/负载|电子负载/.test(label)) return IconLoad
  if (/热|热电偶|热像/.test(label)) return IconThermo
  if (/围栏|急停|防护|安全/.test(label)) return IconShield
  if (/脉冲|信号|驱动|模块|台/.test(label)) return IconChip
  return IconProbe
}
