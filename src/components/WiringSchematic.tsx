import type { ReactNode } from 'react'

/**
 * Simplified qualitative wiring diagrams.
 * Only topologies we can draw correctly — no numeric ratings.
 */

export function WiringSchematic({ testId }: { testId: string }) {
  if (testId === 'double-pulse' || testId === 'switching-spike') {
    return <HalfBridgePulse />
  }
  if (testId === 'gate-drive') {
    return <GateProbe />
  }
  if (
    testId === 'voltage-ripple' ||
    testId === 'current-ripple' ||
    testId === 'efficiency' ||
    testId === 'dynamic-response' ||
    testId === 'ocp'
  ) {
    return <SourceDutLoad />
  }
  if (testId === 'thermal-rise') {
    return <ThermalPoints />
  }
  if (testId === 'hipot') {
    return <HipotBarrier />
  }
  return null
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <figure className="schematic">
      <figcaption className="schematic-caption">{title}</figcaption>
      <svg viewBox="0 0 320 180" className="schematic-svg" aria-hidden="true">
        {children}
      </svg>
    </figure>
  )
}

function HalfBridgePulse() {
  return (
    <Panel title="双脉冲功率回路示意">
      <text x="16" y="28" className="sch-label">
        直流母线
      </text>
      <path d="M40 40 H280" className="sch-wire" />
      <path d="M40 40 V150 H280 V40" className="sch-wire" />
      <path d="M70 70 v30 M82 70 v30 M70 75 H82 M70 95 H82" className="sch-wire" />
      <text x="58" y="118" className="sch-label">
        Cbus
      </text>
      <path d="M160 40 V70" className="sch-wire" />
      <path d="M150 70 H170 L160 90 Z" className="sch-fill" />
      <path d="M160 90 V110" className="sch-wire" />
      <text x="174" y="84" className="sch-label">
        DUT
      </text>
      <path
        d="M160 110 c8 0 8-14 16-14 s8 14 16 14 8-14 16-14 8 14 16 14"
        className="sch-wire"
      />
      <path d="M224 110 H240 V40" className="sch-wire" />
      <text x="196" y="132" className="sch-label">
        L
      </text>
      <path d="M160 78 H130" className="sch-probe" />
      <text x="88" y="82" className="sch-label sch-label--accent">
        Vds
      </text>
      <path d="M200 110 V150" className="sch-probe" />
      <text x="204" y="164" className="sch-label sch-label--accent">
        Id
      </text>
    </Panel>
  )
}

function GateProbe() {
  return (
    <Panel title="栅极就近探点示意">
      <rect x="40" y="50" width="70" height="70" className="sch-box" />
      <text x="58" y="90" className="sch-label">
        驱动
      </text>
      <path d="M110 85 H150" className="sch-wire" />
      <path d="M150 60 V110" className="sch-wire" />
      <path d="M150 85 H190" className="sch-wire" />
      <path d="M190 70 h30 v30 h-30" className="sch-box" />
      <text x="196" y="90" className="sch-label">
        G
      </text>
      <path d="M205 100 v30 M190 130 h30" className="sch-wire" />
      <text x="228" y="134" className="sch-label">
        S
      </text>
      <path d="M205 70 V48 H240" className="sch-probe" />
      <text x="244" y="52" className="sch-label sch-label--accent">
        探头
      </text>
    </Panel>
  )
}

function SourceDutLoad() {
  return (
    <Panel title="源—被测物—负载示意">
      <rect x="24" y="55" width="60" height="60" className="sch-box" />
      <text x="38" y="90" className="sch-label">
        源
      </text>
      <path d="M84 85 H120" className="sch-wire" />
      <rect x="120" y="55" width="70" height="60" className="sch-box" />
      <text x="138" y="90" className="sch-label">
        DUT
      </text>
      <path d="M190 85 H226" className="sch-wire" />
      <rect x="226" y="55" width="70" height="60" className="sch-box" />
      <text x="242" y="90" className="sch-label">
        负载
      </text>
      <path d="M155 55 V36" className="sch-probe" />
      <text x="120" y="30" className="sch-label sch-label--accent">
        测点
      </text>
    </Panel>
  )
}

function ThermalPoints() {
  return (
    <Panel title="测温布置示意">
      <rect x="50" y="40" width="220" height="90" className="sch-box" />
      <text x="140" y="88" className="sch-label">
        被测物
      </text>
      <circle cx="90" cy="60" r="5" className="sch-fill" />
      <circle cx="160" cy="55" r="5" className="sch-fill" />
      <circle cx="230" cy="70" r="5" className="sch-fill" />
      <text x="72" y="36" className="sch-label sch-label--accent">
        热电偶
      </text>
      <text x="148" y="36" className="sch-label sch-label--accent">
        热点
      </text>
      <text x="214" y="36" className="sch-label sch-label--accent">
        外壳
      </text>
    </Panel>
  )
}

function HipotBarrier() {
  return (
    <Panel title="耐压隔离示意">
      <rect x="30" y="45" width="90" height="80" className="sch-box" />
      <text x="52" y="90" className="sch-label">
        初级
      </text>
      <path
        d="M120 85 H150"
        className="sch-wire"
        strokeDasharray="4 3"
      />
      <path d="M150 50 V120" className="sch-wire" strokeDasharray="4 3" />
      <text x="138" y="40" className="sch-label sch-label--accent">
        隔离
      </text>
      <rect x="170" y="45" width="90" height="80" className="sch-box" />
      <text x="192" y="90" className="sch-label">
        次级
      </text>
      <path d="M75 45 V28 H220 V45" className="sch-probe" />
      <text x="120" y="22" className="sch-label sch-label--accent">
        耐压仪
      </text>
    </Panel>
  )
}
