import type { ReactNode } from 'react'

/**
 * Qualitative wiring diagrams — only topologies drawn correctly.
 * No numeric ratings. Every voltage probe shows both ends.
 */

export function WiringSchematic({ testId }: { testId: string }) {
  switch (testId) {
    case 'double-pulse':
      return <DoublePulseClamp />
    case 'switching-spike':
      return <SwitchNodeSpike />
    case 'gate-drive':
      return <GateProbe />
    case 'voltage-ripple':
      return <OutputCapRipple />
    case 'current-ripple':
      return <InductorCurrentSense />
    case 'efficiency':
      return <EfficiencyMeters />
    case 'dynamic-response':
      return <DynamicLoadProbe />
    case 'ocp':
      return <OcpSense />
    case 'thermal-rise':
      return <ThermalPoints />
    case 'hipot':
      return <HipotBarrier />
    default:
      return null
  }
}

function Panel({
  title,
  ariaLabel,
  viewBox = '0 0 420 260',
  children,
}: {
  title: string
  ariaLabel: string
  viewBox?: string
  children: ReactNode
}) {
  return (
    <figure className="schematic">
      <figcaption className="schematic-caption">{title}</figcaption>
      <svg
        viewBox={viewBox}
        className="schematic-svg"
        role="img"
        aria-label={ariaLabel}
      >
        <title>{ariaLabel}</title>
        {children}
      </svg>
    </figure>
  )
}

/** MOSFET n-channel symbol: drain top, source bottom, gate left. */
function Mosfet({
  x,
  y,
  label,
  gateTiedToSource = false,
}: {
  x: number
  y: number
  label: string
  gateTiedToSource?: boolean
}) {
  // Local coords: drain at (x, y-18), source (x, y+18), gate (x-14, y)
  return (
    <g>
      <path
        d={`M${x} ${y - 22} V${y - 8} M${x - 8} ${y - 8} H${x + 8}
            M${x - 8} ${y} H${x + 8}
            M${x - 8} ${y + 8} H${x + 8}
            M${x} ${y + 8} V${y + 22}`}
        className="sch-wire"
      />
      <path d={`M${x - 14} ${y - 10} V${y + 10}`} className="sch-wire" />
      <path d={`M${x - 22} ${y} H${x - 14}`} className="sch-wire" />
      {gateTiedToSource ? (
        <path
          d={`M${x - 22} ${y} V${y + 22} H${x}`}
          className="sch-wire"
        />
      ) : null}
      <text x={x + 12} y={y + 4} className="sch-label">
        {label}
      </text>
    </g>
  )
}

/**
 * Clamped inductive double-pulse:
 * DC+/DC− rails; Vin & Cbus across rails;
 * HS freewheel (gate–source tied) drain→DC+ source→SW;
 * L from DC+ to SW; DUT LS drain→SW, source→Id→DC−;
 * driver→Rg→G, Kelvin return to source;
 * Vds / Vgs both ends; Id at sense.
 */
function DoublePulseClamp() {
  return (
    <Panel
      title="双脉冲钳位电感回路"
      ariaLabel="双脉冲接线示意：直流源与母线电容跨接正负母线；高侧关断器件作续流；电感并接于高侧；低侧为被测 MOSFET，源极经电流传感回负母线；驱动经栅极电阻接栅极并以开尔文回源；漏源与栅源探头均标出两端；电流在传感处测量"
      viewBox="0 0 520 340"
    >
      <path d="M40 30 H380" className="sch-wire" />
      <path d="M40 300 H380" className="sch-wire" />
      <text x="8" y="34" className="sch-label sch-label--accent">
        DC+
      </text>
      <text x="8" y="304" className="sch-label sch-label--accent">
        DC−
      </text>

      {/* DC supply */}
      <circle cx="70" cy="80" r="16" className="sch-box" fill="none" />
      <path d="M70 30 V64 M70 96 V300" className="sch-wire" />
      <text x="64" y="84" className="sch-label">
        +
      </text>
      <text x="52" y="120" className="sch-label">
        直流源
      </text>

      {/* Cbus */}
      <path
        d="M110 70 V100 M122 70 V100 M110 75 H122 M110 95 H122"
        className="sch-wire"
      />
      <path d="M116 30 V70 M116 100 V300" className="sch-wire" />
      <text x="102" y="118" className="sch-label">
        Cbus
      </text>

      {/* HS + L + SW + DUT power column at x=250 */}
      <Mosfet x={250} y={80} label="HS续流" gateTiedToSource />
      <path d="M250 30 V58" className="sch-wire" />
      <path d="M250 102 V140" className="sch-wire" />
      <circle cx="250" cy="140" r="3" className="sch-fill" />
      <text x="260" y="136" className="sch-label sch-label--accent">
        SW
      </text>
      <text x="208" y="54" className="sch-label">
        G↔S关断
      </text>

      <path
        d="M310 30 V58 c7 0 7-12 14-12 s7 12 14 12 7-12 14-12 7 12 14 12 V140 H250"
        className="sch-wire"
      />
      <text x="350" y="90" className="sch-label">
        L
      </text>

      <Mosfet x={250} y={185} label="DUT" />
      <path d="M250 140 V163" className="sch-wire" />

      <path d="M250 207 V222" className="sch-wire" />
      <rect x="236" y="222" width="28" height="16" className="sch-box" />
      <text x="268" y="234" className="sch-label sch-label--accent">
        Id传感
      </text>
      <path d="M250 238 V300" className="sch-wire" />
      <text x="300" y="234" className="sch-label sch-label--accent">
        Id
      </text>

      {/* Driver between Cbus and DUT column — clear of DC source & Cbus legs */}
      <rect x="145" y="205" width="50" height="36" className="sch-box" />
      <text x="155" y="227" className="sch-label">
        驱动
      </text>
      <path
        d="M195 223 H205 l4-6 4 12 4-12 4 12 4-6 H228"
        className="sch-wire"
      />
      <text x="208" y="210" className="sch-label">
        Rg
      </text>
      {/* Kelvin return along bottom to DUT source — no power-leg overlap */}
      <path
        d="M170 241 V255 H250"
        className="sch-wire"
        strokeDasharray="3 2"
      />
      <text x="175" y="272" className="sch-label">
        开尔文回源
      </text>

      {/* Vds: separate horizontal stubs, no shared vertical */}
      <path d="M250 140 H400" className="sch-probe" />
      <text x="404" y="144" className="sch-label sch-label--accent">
        Vds+
      </text>
      <path d="M250 207 H400" className="sch-probe" />
      <text x="404" y="211" className="sch-label sch-label--accent">
        Vds−
      </text>

      {/* Vgs: from DUT gate only, routed right on own lanes */}
      <path d="M228 185 H228 V160 H460" className="sch-probe" />
      <text x="464" y="164" className="sch-label sch-label--accent">
        Vgs+(G)
      </text>
      <path d="M250 207 H280 V190 H460" className="sch-probe" />
      <text x="464" y="194" className="sch-label sch-label--accent">
        Vgs−(S)
      </text>
    </Panel>
  )
}

/** Switch-node spike: probe across SW to DC− (both ends). */
function SwitchNodeSpike() {
  return (
    <Panel
      title="开关节点尖峰测点"
      ariaLabel="开关尖峰接线示意：正负母线与母线电容；半桥开关节点；差分或同轴探头正极接开关节点、负极接负母线参考，两端均标出"
      viewBox="0 0 400 240"
    >
      <path d="M50 40 H340" className="sch-wire" />
      <path d="M50 200 H340" className="sch-wire" />
      <text x="16" y="44" className="sch-label sch-label--accent">
        DC+
      </text>
      <text x="16" y="204" className="sch-label sch-label--accent">
        DC−
      </text>
      <path d="M80 70 V100 M92 70 V100 M80 75 H92 M80 95 H92" className="sch-wire" />
      <path d="M86 40 V70 M86 100 V200" className="sch-wire" />
      <text x="70" y="120" className="sch-label">
        Cbus
      </text>
      <Mosfet x={180} y={80} label="上管" gateTiedToSource />
      <path d="M180 40 V58" className="sch-wire" />
      <path d="M180 102 V120" className="sch-wire" />
      <circle cx="180" cy="120" r="2.5" className="sch-fill" />
      <text x="190" y="118" className="sch-label sch-label--accent">
        SW
      </text>
      <Mosfet x={180} y={155} label="下管" />
      <path d="M180 120 V133" className="sch-wire" />
      <path d="M180 177 V200" className="sch-wire" />
      {/* Probe both ends */}
      <path d="M180 120 H300 V100" className="sch-probe" />
      <path d="M180 200 H300 V140" className="sch-probe" />
      <text x="306" y="104" className="sch-label sch-label--accent">
        探头+
      </text>
      <text x="306" y="144" className="sch-label sch-label--accent">
        探头−(DC−)
      </text>
      <text x="220" y="70" className="sch-label">
        小环路就近取点
      </text>
    </Panel>
  )
}

function GateProbe() {
  return (
    <Panel
      title="栅极就近探点"
      ariaLabel="栅极驱动接线示意：驱动输出经栅极电阻至 MOSFET 栅极；驱动回线开尔文接源极；栅源探头正极接栅极、负极接源极参考，两端均标出"
      viewBox="0 0 400 220"
    >
      <rect x="30" y="70" width="56" height="50" className="sch-box" />
      <text x="42" y="100" className="sch-label">
        驱动
      </text>
      <path d="M86 95 H120" className="sch-wire" />
      <path
        d="M120 95 l4-6 4 12 4-12 4 12 4-6 H160"
        className="sch-wire"
      />
      <text x="124" y="78" className="sch-label">
        Rg
      </text>
      <Mosfet x={200} y={95} label="MOSFET" />
      <path d="M160 95 H178" className="sch-wire" />
      {/* Drain / source rails hint */}
      <path d="M200 73 V40 H260" className="sch-wire" />
      <text x="264" y="44" className="sch-label">
        D
      </text>
      <path d="M200 117 V160 H260" className="sch-wire" />
      <text x="264" y="164" className="sch-label">
        S
      </text>
      {/* Kelvin return */}
      <path d="M58 120 V150 H200" className="sch-wire" strokeDasharray="3 2" />
      <text x="70" y="168" className="sch-label">
        驱动回线→源极
      </text>
      {/* Vgs both ends */}
      <path d="M178 95 H178 V60 H330" className="sch-probe" />
      <path d="M200 117 H250 V130 H330" className="sch-probe" />
      <text x="336" y="64" className="sch-label sch-label--accent">
        Vgs+(G)
      </text>
      <text x="336" y="134" className="sch-label sch-label--accent">
        Vgs−(S)
      </text>
    </Panel>
  )
}

function OutputCapRipple() {
  return (
    <Panel
      title="输出电容纹波测点"
      ariaLabel="电压纹波接线示意：变换器输出接输出电容与负载；纹波探头正极与负极分别接在输出电容两端就近焊盘"
      viewBox="0 0 400 220"
    >
      <rect x="30" y="70" width="70" height="60" className="sch-box" />
      <text x="42" y="105" className="sch-label">
        变换器
      </text>
      <path d="M100 85 H150" className="sch-wire" />
      <path d="M100 115 H150" className="sch-wire" />
      <text x="118" y="78" className="sch-label sch-label--accent">
        Vout+
      </text>
      <text x="118" y="140" className="sch-label sch-label--accent">
        Vout−
      </text>
      {/* Cout */}
      <path d="M150 70 V110 M162 70 V110 M150 75 H162 M150 105 H162" className="sch-wire" />
      <path d="M156 55 H156 V70 M156 110 V145" className="sch-wire" />
      <path d="M120 55 H200 M120 145 H200" className="sch-wire" />
      <text x="168" y="95" className="sch-label">
        Cout
      </text>
      {/* Load */}
      <path d="M200 85 H230 M200 115 H230" className="sch-wire" />
      <rect x="230" y="78" width="50" height="44" className="sch-box" />
      <text x="242" y="104" className="sch-label">
        负载
      </text>
      {/* Probe across Cout — routed above/below load */}
      <path d="M156 70 H310 V60" className="sch-probe" />
      <path d="M156 110 H200 V140 H310" className="sch-probe" />
      <text x="316" y="64" className="sch-label sch-label--accent">
        探头+
      </text>
      <text x="316" y="144" className="sch-label sch-label--accent">
        探头−
      </text>
      <text x="40" y="190" className="sch-label">
        就近电容焊盘 · 最小地环
      </text>
    </Panel>
  )
}

function InductorCurrentSense() {
  return (
    <Panel
      title="电感电流单线传感"
      ariaLabel="电流纹波接线示意：源与变换器之间的电感支路；电流探头只夹电感单根导体；标注探头方向"
      viewBox="0 0 400 220"
    >
      <rect x="30" y="80" width="50" height="50" className="sch-box" />
      <text x="42" y="110" className="sch-label">
        源
      </text>
      <path d="M80 105 H120" className="sch-wire" />
      <path
        d="M120 105 c8 0 8-14 16-14 s8 14 16 14 8-14 16-14 8 14 16 14"
        className="sch-wire"
      />
      <text x="148" y="80" className="sch-label">
        L
      </text>
      <path d="M184 105 H220" className="sch-wire" />
      <rect x="220" y="80" width="60" height="50" className="sch-box" />
      <text x="232" y="110" className="sch-label">
        变换器
      </text>
      <path d="M280 105 H320" className="sch-wire" />
      <rect x="320" y="80" width="50" height="50" className="sch-box" />
      <text x="330" y="110" className="sch-label">
        负载
      </text>
      {/* Current probe around single conductor */}
      <ellipse cx="152" cy="105" rx="22" ry="28" className="sch-box" fill="none" />
      <text x="130" y="160" className="sch-label sch-label--accent">
        电流探头（单线）
      </text>
      <text x="40" y="190" className="sch-label">
        勿同时夹往返线
      </text>
    </Panel>
  )
}

function EfficiencyMeters() {
  return (
    <Panel
      title="输入输出功率计量"
      ariaLabel="效率测试接线示意：可编程源经功率计输入电压电流通道至被测物；被测物输出经功率计输出通道至电子负载；输入与输出通道分开标注"
      viewBox="0 0 480 240"
    >
      <rect x="20" y="90" width="54" height="50" className="sch-box" />
      <text x="34" y="120" className="sch-label">
        源
      </text>
      <path d="M74 100 H110 M74 130 H110" className="sch-wire" />
      <rect x="110" y="75" width="80" height="80" className="sch-box" />
      <text x="128" y="108" className="sch-label">
        功率计
      </text>
      <text x="128" y="126" className="sch-label">
        输入侧
      </text>
      <path d="M190 100 H230 M190 130 H230" className="sch-wire" />
      <rect x="230" y="90" width="54" height="50" className="sch-box" />
      <text x="242" y="120" className="sch-label">
        DUT
      </text>
      <path d="M284 100 H324 M284 130 H324" className="sch-wire" />
      <rect x="324" y="75" width="80" height="80" className="sch-box" />
      <text x="342" y="108" className="sch-label">
        功率计
      </text>
      <text x="342" y="126" className="sch-label">
        输出侧
      </text>
      <path d="M404 100 H430 M404 130 H430" className="sch-wire" />
      <rect x="430" y="90" width="40" height="50" className="sch-box" />
      <text x="434" y="112" className="sch-label">
        电子
      </text>
      <text x="434" y="128" className="sch-label">
        负载
      </text>
      <text x="124" y="60" className="sch-label sch-label--accent">
        Vin · Iin
      </text>
      <text x="338" y="60" className="sch-label sch-label--accent">
        Vout · Iout
      </text>
      <text x="40" y="200" className="sch-label">
        功率线短粗 · 传感线分开
      </text>
    </Panel>
  )
}

function DynamicLoadProbe() {
  return (
    <Panel
      title="动态负载电压测点"
      ariaLabel="动态响应接线示意：被测电源输出电容与电子负载；电压探头正极与负极接在规范规定的输出测点两端；触发与负载同步"
      viewBox="0 0 420 240"
    >
      <rect x="24" y="80" width="74" height="60" className="sch-box" />
      <text x="36" y="114" className="sch-label">
        被测电源
      </text>
      <path d="M98 95 H140 M98 125 H140" className="sch-wire" />
      <path
        d="M140 78 V118 M152 78 V118 M140 83 H152 M140 113 H152"
        className="sch-wire"
      />
      <text x="158" y="104" className="sch-label">
        Cout
      </text>
      <path d="M146 95 H210 M146 125 H210" className="sch-wire" />
      <rect x="210" y="85" width="74" height="50" className="sch-box" />
      <text x="222" y="114" className="sch-label">
        电子负载
      </text>
      <path d="M146 70 H340 V88" className="sch-probe" />
      <path d="M146 135 H340 V150" className="sch-probe" />
      <text x="346" y="92" className="sch-label sch-label--accent">
        Vout+
      </text>
      <text x="346" y="154" className="sch-label sch-label--accent">
        Vout−
      </text>
      <path
        d="M247 135 V180 H60 V140"
        className="sch-probe"
        strokeDasharray="3 2"
      />
      <text x="120" y="198" className="sch-label sch-label--accent">
        触发同步
      </text>
    </Panel>
  )
}

function OcpSense() {
  return (
    <Panel
      title="过流保护传感与监测"
      ariaLabel="过流保护接线示意：源至被测物至可编程负载；电流传感串在功率回路；电压探头监测输出两端；故障旗标引出"
      viewBox="0 0 420 230"
    >
      <rect x="20" y="80" width="50" height="50" className="sch-box" />
      <text x="32" y="110" className="sch-label">
        源
      </text>
      <path d="M70 105 H110" className="sch-wire" />
      <rect x="110" y="80" width="60" height="50" className="sch-box" />
      <text x="124" y="110" className="sch-label">
        DUT
      </text>
      <path d="M170 105 H200" className="sch-wire" />
      <rect x="200" y="92" width="36" height="26" className="sch-box" />
      <text x="206" y="110" className="sch-label sch-label--accent">
        Id
      </text>
      <path d="M236 105 H270" className="sch-wire" />
      <rect x="270" y="75" width="70" height="60" className="sch-box" />
      <text x="282" y="100" className="sch-label">
        可编程
      </text>
      <text x="290" y="116" className="sch-label">
        负载
      </text>
      {/* Vout monitor both ends */}
      <path d="M140 80 V50 H360" className="sch-probe" />
      <path d="M140 130 V160 H360" className="sch-probe" />
      <text x="364" y="54" className="sch-label sch-label--accent">
        Vout+
      </text>
      <text x="364" y="164" className="sch-label sch-label--accent">
        Vout−
      </text>
      <path d="M170 90 H170 V40 H220" className="sch-probe" />
      <text x="224" y="44" className="sch-label sch-label--accent">
        故障旗标
      </text>
      <text x="40" y="200" className="sch-label">
        电流通道串入功率回路
      </text>
    </Panel>
  )
}

function ThermalPoints() {
  return (
    <Panel
      title="测温点布置"
      ariaLabel="温升测试布置示意：被测物表面布置热电偶测点，覆盖器件热点与外壳；信号线远离开关节点"
      viewBox="0 0 400 220"
    >
      <rect x="60" y="50" width="220" height="100" className="sch-box" />
      <text x="140" y="105" className="sch-label">
        被测物
      </text>
      <circle cx="100" cy="70" r="6" className="sch-fill" />
      <circle cx="170" cy="65" r="6" className="sch-fill" />
      <circle cx="240" cy="80" r="6" className="sch-fill" />
      <text x="80" y="40" className="sch-label sch-label--accent">
        热电偶
      </text>
      <text x="150" y="40" className="sch-label sch-label--accent">
        热点
      </text>
      <text x="220" y="40" className="sch-label sch-label--accent">
        外壳
      </text>
      <path d="M100 76 V170 H40" className="sch-probe" />
      <path d="M170 71 V170" className="sch-probe" />
      <path d="M240 86 V170 H300" className="sch-probe" />
      <text x="120" y="190" className="sch-label">
        记录仪（线远离开关节点）
      </text>
    </Panel>
  )
}

function HipotBarrier() {
  return (
    <Panel
      title="耐压隔离与端子短接"
      ariaLabel="绝缘耐压接线示意：初级侧各端子短接在一起；次级侧各端子短接在一起；耐压仪接在两侧短接点之间；中间为隔离屏障"
      viewBox="0 0 440 260"
    >
      <rect x="40" y="70" width="120" height="110" className="sch-box" />
      <text x="74" y="140" className="sch-label">
        初级侧
      </text>
      <circle cx="70" cy="95" r="4" className="sch-fill" />
      <circle cx="100" cy="95" r="4" className="sch-fill" />
      <circle cx="130" cy="95" r="4" className="sch-fill" />
      <path d="M70 95 H130" className="sch-wire" />
      <text x="72" y="84" className="sch-label sch-label--accent">
        端子短接
      </text>
      <path d="M100 95 V48" className="sch-wire" />
      <text x="48" y="40" className="sch-label sch-label--accent">
        短接点A
      </text>

      <path d="M200 55 V200" className="sch-wire" strokeDasharray="4 3" />
      <path d="M208 55 V200" className="sch-wire" strokeDasharray="4 3" />
      <text x="186" y="48" className="sch-label sch-label--accent">
        隔离
      </text>

      <rect x="250" y="70" width="120" height="110" className="sch-box" />
      <text x="284" y="140" className="sch-label">
        次级侧
      </text>
      <circle cx="280" cy="95" r="4" className="sch-fill" />
      <circle cx="310" cy="95" r="4" className="sch-fill" />
      <circle cx="340" cy="95" r="4" className="sch-fill" />
      <path d="M280 95 H340" className="sch-wire" />
      <text x="282" y="84" className="sch-label sch-label--accent">
        端子短接
      </text>
      <path d="M310 95 V48" className="sch-wire" />
      <text x="300" y="40" className="sch-label sch-label--accent">
        短接点B
      </text>

      <rect x="160" y="214" width="90" height="28" className="sch-box" />
      <text x="178" y="232" className="sch-label">
        耐压仪
      </text>
      <path d="M100 48 V228 H160" className="sch-probe" />
      <path d="M310 48 V228 H250" className="sch-probe" />
      <text x="40" y="232" className="sch-label sch-label--accent">
        HV
      </text>
      <text x="360" y="232" className="sch-label sch-label--accent">
        RETURN
      </text>
    </Panel>
  )
}
