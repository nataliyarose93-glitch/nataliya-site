#!/usr/bin/env python3
"""Generate pin-anchored wiring schematics with schemdraw (build-time only).

Every connection uses element anchors. A post-check verifies recorded
wire endpoints land on known pins or joints.
"""

from __future__ import annotations

import sys
from dataclasses import dataclass, field
from pathlib import Path

import schemdraw
import schemdraw.elements as elm
from schemdraw.util import Point

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "public" / "schematics"

STROKE = "#d7e6f0"
ACCENT = "#5eb8d9"
MUTED = "#8aa0b0"
BG = "#0d2233"
FONT = "Droid Sans Fallback, WenQuanYi Micro Hei, sans-serif"
TOL = 0.12


def P(x: float, y: float) -> Point:
    return Point((x, y))


@dataclass
class NetCheck:
    pins: dict[str, Point] = field(default_factory=dict)
    joints: list[Point] = field(default_factory=list)
    wire_ends: list[tuple[str, Point]] = field(default_factory=list)

    def add_pin(self, name: str, p: Point) -> None:
        self.pins[name] = Point(p)

    def add_joint(self, p: Point) -> None:
        self.joints.append(Point(p))

    def add_wire(self, name: str, a: Point, b: Point) -> None:
        self.wire_ends.append((f"{name}:a", Point(a)))
        self.wire_ends.append((f"{name}:b", Point(b)))

    def near(self, p: Point) -> bool:
        for q in list(self.pins.values()) + self.joints:
            if abs(p.x - q.x) <= TOL and abs(p.y - q.y) <= TOL:
                return True
        return False

    def validate(self) -> list[str]:
        return [
            f"{name} at ({p.x:.3f},{p.y:.3f}) not on pin/joint"
            for name, p in self.wire_ends
            if not self.near(p)
        ]


def style(d: schemdraw.Drawing) -> None:
    d.config(unit=2.5, fontsize=11, font=FONT, color=STROKE, lw=1.5)


def save(d: schemdraw.Drawing, name: str) -> Path:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    path = OUT_DIR / f"{name}.svg"
    d.save(str(path))
    recolor(path)
    return path


def recolor(path: Path) -> None:
    text = path.read_text(encoding="utf-8")
    if "background:" not in text[:500]:
        text = text.replace("<svg ", f'<svg style="background:{BG}" ', 1)
    for old in (
        'stroke="black"',
        "stroke='#000000'",
        'stroke="#000000"',
        'fill="black"',
        'fill="#000000"',
    ):
        repl = (
            f'stroke="{STROKE}"'
            if "stroke" in old
            else f'fill="{STROKE}"'
        )
        text = text.replace(old, repl)
    # Prefer CJK-capable font in every text node
    text = text.replace('font-family="sans"', f'font-family="{FONT}"')
    text = text.replace("font-family='sans'", f"font-family='{FONT}'")
    if "Droid Sans Fallback" not in text[:900]:
        face = (
            "<defs><style type=\"text/css\">"
            "text,tspan{font-family:'Droid Sans Fallback',"
            "'WenQuanYi Micro Hei',sans-serif !important;}"
            "</style></defs>"
        )
        idx = text.find(">")
        text = text[: idx + 1] + face + text[idx + 1 :]
    path.write_text(text, encoding="utf-8")


def line(d, chk: NetCheck, name: str, a, b, **kw):
    pa, pb = Point(a), Point(b)
    d.add(elm.Line(**kw).at(pa).to(pb))
    chk.add_wire(name, pa, pb)
    return pa, pb


def pin(chk: NetCheck, name: str, el, anchor: str) -> Point:
    p = Point(getattr(el, anchor))
    chk.add_pin(f"{name}.{anchor}", p)
    return p


# ── drawings ──────────────────────────────────────────────────────────


def draw_double_pulse() -> NetCheck:
    """DC rails; Vin; Cbus; HS G-S short; L; DUT; Id sense ABOVE return; drive+Kelvin; probes."""
    chk = NetCheck()
    d = schemdraw.Drawing()
    style(d)

    # Rails
    for name, y in (("rail+", 5.0), ("rail-", 0.0)):
        a, b = P(0, y), P(14, y)
        line(d, chk, name, a, b)
        chk.add_joint(a)
        chk.add_joint(b)
    d.add(elm.Label().at(P(0, 5)).label("DC+", loc="left", color=ACCENT))
    d.add(elm.Label().at(P(0, 0)).label("DC−", loc="left", color=ACCENT))

    # DC source
    src = d.add(elm.SourceV().at(P(1.0, 0)).up().toy(P(1.0, 5)).label("直流源", loc="bottom"))
    pin(chk, "src", src, "start")
    pin(chk, "src", src, "end")
    line(d, chk, "src_bot", src.start, P(src.start.x, 0))
    line(d, chk, "src_top", src.end, P(src.end.x, 5))
    chk.add_joint(P(src.start.x, 0))
    chk.add_joint(P(src.end.x, 5))

    # Cbus — parallel plates
    cbus = d.add(elm.Capacitor().at(P(2.6, 0)).up().toy(P(2.6, 5)).label("Cbus", loc="bottom"))
    pin(chk, "cbus", cbus, "start")
    pin(chk, "cbus", cbus, "end")
    line(d, chk, "cbus_bot", cbus.start, P(cbus.start.x, 0))
    line(d, chk, "cbus_top", cbus.end, P(cbus.end.x, 5))
    chk.add_joint(P(cbus.start.x, 0))
    chk.add_joint(P(cbus.end.x, 5))

    # HS freewheel: force theta=0 so channel stays vertical (drain above source)
    hs = d.add(
        elm.NFet(bulk=False).theta(0).anchor("drain").at(P(6.0, 5)).label("HS续流", loc="left")
    )
    pin(chk, "hs", hs, "drain")
    pin(chk, "hs", hs, "source")
    pin(chk, "hs", hs, "gate")
    line(d, chk, "hs_gs", hs.gate, hs.source)
    d.add(elm.Label().at(hs.gate).label("G↔S关断", loc="right", ofst=(0.15, 0.15)))

    sw = Point(hs.source)
    chk.add_joint(sw)
    d.add(elm.Dot().at(sw).color(ACCENT))
    d.add(elm.Label().at(sw).label("SW", loc="left", ofst=(-0.25, 0), color=ACCENT))

    # L: DC+ → SW (draw with absolute ends; hold so direction does not flip next FET)
    L = d.add(
        elm.Inductor().theta(0).at(P(8.8, 5)).down().to(P(8.8, sw.y)).label("L", loc="right").hold()
    )
    pin(chk, "L", L, "start")
    pin(chk, "L", L, "end")
    line(d, chk, "L_top", L.start, P(L.start.x, 5))
    line(d, chk, "L_sw", L.end, sw)
    chk.add_joint(P(L.start.x, 5))

    # DUT: theta=0 again — drain at SW, source below
    dut = d.add(
        elm.NFet(bulk=False).theta(0).anchor("drain").at(sw).label("DUT", loc="left")
    )
    pin(chk, "dut", dut, "drain")
    pin(chk, "dut", dut, "source")
    pin(chk, "dut", dut, "gate")
    dut_s = Point(dut.source)
    assert dut_s.y < sw.y, f"DUT source must be below SW, got source.y={dut_s.y} sw.y={sw.y}"
    chk.add_joint(dut_s)
    d.add(elm.Dot().at(dut_s))

    # Id sense DUT source → DC− (Kelvin joins at dut_s, ABOVE sense body)
    sense = d.add(
        elm.Resistor().at(dut_s).to(P(dut_s.x, 0)).label("Id传感", loc="left", color=ACCENT)
    )
    pin(chk, "sense", sense, "start")
    pin(chk, "sense", sense, "end")
    chk.add_joint(P(dut_s.x, 0))

    # Driver to the right of gate pins so Rg does not cross the channel
    drv = d.add(
        elm.Ic(
            pins=[
                elm.IcPin(name="OUT", side="left", slot="1/2"),
                elm.IcPin(name="COM", side="left", slot="2/2"),
            ],
            size=(1.7, 1.5),
        )
        .at(P(10.2, dut.gate.y - 0.9))
        .label("驱动", loc="center")
    )
    pin(chk, "drv", drv, "OUT")
    pin(chk, "drv", drv, "COM")

    # Rg: OUT → DUT gate
    rg = d.add(elm.Resistor().at(drv.OUT).to(dut.gate).label("Rg", loc="top"))
    pin(chk, "rg", rg, "start")
    pin(chk, "rg", rg, "end")

    # Kelvin COM → DUT source (ABOVE sense) — dashed
    line(d, chk, "kelvin", drv.COM, dut_s, ls="--")
    d.add(
        elm.Label()
        .at(P((drv.COM.x + dut_s.x) / 2, dut_s.y - 0.4))
        .label("开尔文回源", loc="center")
    )

    # Vds both ends
    vds_p, vds_m = P(13.5, sw.y), P(13.5, dut_s.y)
    line(d, chk, "vds+", sw, vds_p, color=ACCENT)
    line(d, chk, "vds-", dut_s, vds_m, color=ACCENT)
    chk.add_joint(vds_p)
    chk.add_joint(vds_m)
    d.add(elm.Label().at(vds_p).label("Vds+", loc="right", color=ACCENT))
    d.add(elm.Label().at(vds_m).label("Vds−", loc="right", color=ACCENT))

    # Vgs both ends
    vgs_p, vgs_m = P(14.8, dut.gate.y), P(14.8, dut_s.y)
    line(d, chk, "vgs+", dut.gate, vgs_p, color=ACCENT)
    line(d, chk, "vgs-", dut_s, vgs_m, color=ACCENT)
    chk.add_joint(vgs_p)
    chk.add_joint(vgs_m)
    d.add(elm.Label().at(vgs_p).label("Vgs+(G)", loc="right", color=ACCENT))
    d.add(elm.Label().at(vgs_m).label("Vgs−(S)", loc="right", color=ACCENT))

    d.add(elm.Label().at(P(0, 6.2)).label("双脉冲钳位电感回路", loc="right"))
    save(d, "double-pulse")
    return chk


def draw_gate_drive() -> NetCheck:
    chk = NetCheck()
    d = schemdraw.Drawing()
    style(d)

    drv = d.add(
        elm.Ic(
            pins=[
                elm.IcPin(name="OUT", side="right", slot="1/2"),
                elm.IcPin(name="COM", side="right", slot="2/2"),
            ],
            size=(1.8, 1.6),
        )
        .at(P(0, 0))
        .label("驱动", loc="center")
    )
    pin(chk, "drv", drv, "OUT")
    pin(chk, "drv", drv, "COM")

    # Vertical MOSFET with gate facing LEFT toward driver
    mos = d.add(
        elm.NFet(bulk=False)
        .theta(0)
        .reverse()
        .anchor("source")
        .at(P(6.0, -0.5))
        .label("MOSFET", loc="right")
    )
    pin(chk, "mos", mos, "gate")
    pin(chk, "mos", mos, "drain")
    pin(chk, "mos", mos, "source")
    d.add(elm.Label().at(mos.drain).label("D", loc="top", color=ACCENT))
    d.add(elm.Label().at(mos.source).label("S", loc="bottom", color=ACCENT))

    # Rg from OUT to gate — pin to pin
    rg = d.add(elm.Resistor().at(drv.OUT).to(mos.gate).label("Rg", loc="top"))
    pin(chk, "rg", rg, "start")
    pin(chk, "rg", rg, "end")

    # Kelvin COM → source
    line(d, chk, "kelvin", drv.COM, mos.source, ls="--")
    d.add(
        elm.Label()
        .at(P((drv.COM.x + mos.source.x) / 2, mos.source.y - 0.55))
        .label("开尔文回源", loc="center")
    )

    tip, ref = P(mos.drain.x + 2.8, mos.gate.y), P(mos.source.x + 2.8, mos.source.y)
    line(d, chk, "vgs+", mos.gate, tip, color=ACCENT)
    line(d, chk, "vgs-", mos.source, ref, color=ACCENT)
    chk.add_joint(tip)
    chk.add_joint(ref)
    d.add(elm.Label().at(tip).label("Vgs+(G)", loc="right", color=ACCENT))
    d.add(elm.Label().at(ref).label("Vgs−(S)", loc="right", color=ACCENT))
    d.add(elm.Label().at(P(0, 2.4)).label("栅极就近探点", loc="right"))

    save(d, "gate-drive")
    return chk


def draw_voltage_ripple() -> NetCheck:
    """Two continuous rails converter→load; Cout between; probe on Cout terminals."""
    chk = NetCheck()
    d = schemdraw.Drawing()
    style(d)

    # schemdraw Ic: slot 2/2 is higher Y (top); put P on top, N on bottom
    conv = d.add(
        elm.Ic(
            pins=[
                elm.IcPin(name="P", side="right", slot="2/2"),
                elm.IcPin(name="N", side="right", slot="1/2"),
            ],
            size=(2.2, 2.0),
        )
        .label("变换器", loc="center")
    )
    pin(chk, "conv", conv, "P")
    pin(chk, "conv", conv, "N")

    load = d.add(
        elm.Ic(
            pins=[
                elm.IcPin(name="P", side="left", slot="2/2"),
                elm.IcPin(name="N", side="left", slot="1/2"),
            ],
            size=(1.8, 2.0),
        )
        .at(P(9.0, 0))
        .label("负载", loc="center")
    )
    pin(chk, "load", load, "P")
    pin(chk, "load", load, "N")

    # Continuous rails — single wire each
    line(d, chk, "vout+", conv.P, load.P)
    line(d, chk, "vout-", conv.N, load.N)
    d.add(elm.Label().at(conv.P).label("Vout+", loc="top", ofst=(0.4, 0.1), color=ACCENT))
    d.add(elm.Label().at(conv.N).label("Vout−", loc="bottom", ofst=(0.4, -0.1), color=ACCENT))

    # Cout between rails (parallel plates) — start at bottom rail, end at top
    assert conv.P.y > conv.N.y, "Vout+ must be above Vout−"
    cx = (conv.P.x + load.P.x) / 2 - 0.8
    cout = d.add(
        elm.Capacitor()
        .at(P(cx, conv.N.y))
        .to(P(cx, conv.P.y))
        .label("Cout", loc="bottom")
    )
    pin(chk, "cout", cout, "start")
    pin(chk, "cout", cout, "end")
    chk.add_joint(P(cx, conv.N.y))
    chk.add_joint(P(cx, conv.P.y))

    # Probe on Cout's two terminals
    tip, ref = P(cx + 1.6, conv.P.y), P(cx + 1.6, conv.N.y)
    line(d, chk, "pr+", P(cx, conv.P.y), tip, color=ACCENT)
    line(d, chk, "pr-", P(cx, conv.N.y), ref, color=ACCENT)
    chk.add_joint(tip)
    chk.add_joint(ref)
    d.add(elm.Label().at(tip).label("探头+", loc="right", color=ACCENT))
    d.add(elm.Label().at(ref).label("探头−", loc="right", color=ACCENT))

    d.add(elm.Label().at(P(0, 2.8)).label("输出电容纹波测点", loc="right"))
    save(d, "voltage-ripple")
    return chk


def draw_current_ripple() -> NetCheck:
    """Named Buck: Vin, SW FET (driven), diode, L, Cout, load; probe around L conductor."""
    chk = NetCheck()
    d = schemdraw.Drawing()
    style(d)

    # Ground rail
    line(d, chk, "gnd", P(0, 0), P(10, 0))
    chk.add_joint(P(0, 0))
    chk.add_joint(P(10, 0))
    d.add(elm.Label().at(P(0, 0)).label("Vin−/PGND", loc="left", color=ACCENT))

    # Vin+ stub
    line(d, chk, "vin+", P(0, 4), P(1.5, 4))
    chk.add_joint(P(0, 4))
    chk.add_joint(P(1.5, 4))
    d.add(elm.Label().at(P(0, 4)).label("Vin+", loc="left", color=ACCENT))

    # High-side switch (vertical, theta=0)
    swf = d.add(
        elm.NFet(bulk=False).theta(0).anchor("drain").at(P(1.5, 4)).label("SW管", loc="left")
    )
    pin(chk, "swf", swf, "drain")
    pin(chk, "swf", swf, "source")
    pin(chk, "swf", swf, "gate")
    # Gate driven (not floating) — stub from left of gate pin
    gdrv = P(swf.gate.x + 1.2, swf.gate.y)  # gate is on the right of channel
    line(d, chk, "gdrv", swf.gate, gdrv)
    chk.add_joint(gdrv)
    d.add(elm.Label().at(gdrv).label("驱动", loc="right", color=ACCENT))

    sw = Point(swf.source)
    chk.add_joint(sw)
    d.add(elm.Dot().at(sw).color(ACCENT))
    d.add(elm.Label().at(sw).label("SW", loc="bottom", ofst=(0, -0.15), color=ACCENT))

    # Freewheel diode: cathode toward Vin+, anode at SW
    diode = d.add(elm.Diode().reverse().at(sw).up().toy(P(sw.x, 4)))
    pin(chk, "d", diode, "start")
    pin(chk, "d", diode, "end")
    line(d, chk, "d_top", diode.end, P(1.5, 4))
    chk.add_joint(P(1.5, 4))

    # Series conductor out of SW (probe encircles THIS wire), then L to Vout
    sense_wire = d.add(elm.Line().at(sw).right().length(1.1))
    chk.add_pin("sense_wire.start", sense_wire.start)
    chk.add_pin("sense_wire.end", sense_wire.end)
    chk.add_wire("sense_wire", sense_wire.start, sense_wire.end)
    stub = Point(sense_wire.end)
    chk.add_joint(stub)
    L = d.add(elm.Inductor().at(stub).right().label("L", loc="top"))
    pin(chk, "L", L, "start")
    pin(chk, "L", L, "end")
    vout = Point(L.end)
    chk.add_joint(vout)
    d.add(elm.Dot().at(vout))
    d.add(elm.Label().at(vout).label("Vout", loc="top", ofst=(0, 0.25), color=ACCENT))

    # Current probe around the series conductor — not the inductor body
    d.add(
        elm.Encircle([sense_wire], padx=0.25, pady=0.55, includelabels=False)
        .linestyle("--")
        .color(ACCENT)
        .label("电流探头(串入导线)", loc="bottom", color=ACCENT)
    )

    # Cout
    cout = d.add(elm.Capacitor().at(vout).down().to(P(vout.x, 0)).label("Cout", loc="right"))
    pin(chk, "cout", cout, "start")
    pin(chk, "cout", cout, "end")
    line(d, chk, "cout_g", cout.end, P(cout.end.x, 0))
    chk.add_joint(P(cout.end.x, 0))

    # Load
    load = d.add(
        elm.ResistorIEC()
        .at(P(vout.x + 2.0, 0))
        .up()
        .to(P(vout.x + 2.0, vout.y))
        .label("负载", loc="right")
    )
    pin(chk, "load", load, "start")
    pin(chk, "load", load, "end")
    line(d, chk, "load_top", load.end, vout)
    line(d, chk, "load_bot", load.start, P(load.start.x, 0))
    chk.add_joint(P(load.start.x, 0))

    d.add(elm.Label().at(P(0, 5.2)).label("Buck 拓扑 · 电感电流传感", loc="right"))
    save(d, "current-ripple")
    return chk


def draw_switching_spike() -> NetCheck:
    """HS + LS both driven; L from SW (return to DC+); probe SW to DC−."""
    chk = NetCheck()
    d = schemdraw.Drawing()
    style(d)

    line(d, chk, "rail+", P(0, 5), P(10, 5))
    line(d, chk, "rail-", P(0, 0), P(10, 0))
    for p in (P(0, 5), P(10, 5), P(0, 0), P(10, 0)):
        chk.add_joint(p)
    d.add(elm.Label().at(P(0, 5)).label("DC+", loc="left", color=ACCENT))
    d.add(elm.Label().at(P(0, 0)).label("DC−", loc="left", color=ACCENT))

    cbus = d.add(elm.Capacitor().at(P(1.4, 0)).up().toy(P(1.4, 5)).label("Cbus", loc="bottom"))
    pin(chk, "cbus", cbus, "start")
    pin(chk, "cbus", cbus, "end")
    line(d, chk, "c_t", cbus.end, P(cbus.end.x, 5))
    line(d, chk, "c_b", cbus.start, P(cbus.start.x, 0))
    chk.add_joint(P(cbus.end.x, 5))
    chk.add_joint(P(cbus.start.x, 0))

    hs = d.add(
        elm.NFet(bulk=False).theta(0).anchor("drain").at(P(4.2, 5)).label("上管", loc="left")
    )
    pin(chk, "hs", hs, "drain")
    pin(chk, "hs", hs, "source")
    pin(chk, "hs", hs, "gate")
    hs_g = P(hs.gate.x + 1.2, hs.gate.y)
    line(d, chk, "hs_drv", hs.gate, hs_g)
    chk.add_joint(hs_g)
    d.add(elm.Label().at(hs_g).label("驱动", loc="right", color=ACCENT))

    sw = Point(hs.source)
    chk.add_joint(sw)
    d.add(elm.Dot().at(sw).color(ACCENT))
    d.add(elm.Label().at(sw).label("SW", loc="left", ofst=(-0.25, 0), color=ACCENT))

    ls = d.add(elm.NFet(bulk=False).theta(0).anchor("drain").at(sw).label("下管", loc="left"))
    pin(chk, "ls", ls, "drain")
    pin(chk, "ls", ls, "source")
    pin(chk, "ls", ls, "gate")
    line(d, chk, "ls_src", ls.source, P(ls.source.x, 0))
    chk.add_joint(P(ls.source.x, 0))
    ls_g = P(ls.gate.x + 1.2, ls.gate.y)
    line(d, chk, "ls_drv", ls.gate, ls_g)
    chk.add_joint(ls_g)
    d.add(elm.Label().at(ls_g).label("驱动", loc="right", color=ACCENT))

    # Inductor from SW clamped/returned to DC+
    L = d.add(elm.Inductor().at(sw).right().label("L", loc="top"))
    pin(chk, "L", L, "start")
    pin(chk, "L", L, "end")
    line(d, chk, "L_ret", L.end, P(L.end.x, 5))
    chk.add_joint(P(L.end.x, 5))

    tip, ref = P(9.2, sw.y), P(9.2, 0)
    line(d, chk, "pr+", sw, tip, color=ACCENT)
    line(d, chk, "pr-", P(ls.source.x, 0), ref, color=ACCENT)
    chk.add_joint(tip)
    chk.add_joint(ref)
    d.add(elm.Label().at(tip).label("探头+", loc="right", color=ACCENT))
    d.add(elm.Label().at(ref).label("探头−(DC−)", loc="right", color=ACCENT))
    d.add(elm.Label().at(P(0, 6)).label("开关节点尖峰测点", loc="right"))

    save(d, "switching-spike")
    return chk


def draw_efficiency() -> NetCheck:
    """Two-wire chain: source → in-meter → DUT → out-meter → load. P on top (slot 2/2)."""
    chk = NetCheck()
    d = schemdraw.Drawing()
    style(d)

    # Place source with + at top
    src = d.add(elm.SourceV().at(P(0, 0)).up().label("源", loc="left"))
    pin(chk, "src", src, "start")
    pin(chk, "src", src, "end")

    def meter(xy, title):
        # slot 2/2 = top (P), slot 1/2 = bottom (N); force theta=0 after SourceV.up()
        m = d.add(
            elm.Ic(
                pins=[
                    elm.IcPin(name="IN_P", side="left", slot="2/2"),
                    elm.IcPin(name="IN_N", side="left", slot="1/2"),
                    elm.IcPin(name="OUT_P", side="right", slot="2/2"),
                    elm.IcPin(name="OUT_N", side="right", slot="1/2"),
                ],
                size=(2.4, 2.0),
            )
            .theta(0)
            .at(xy)
            .label(title, loc="center")
        )
        for n in ("IN_P", "IN_N", "OUT_P", "OUT_N"):
            pin(chk, title.replace("\n", ""), m, n)
        return m

    m_in = meter(P(2.5, 0), "功率计\n输入侧")
    line(d, chk, "s1", src.end, m_in.IN_P)
    line(d, chk, "s2", src.start, m_in.IN_N)

    dut = d.add(
        elm.Ic(
            pins=[
                elm.IcPin(name="IN_P", side="left", slot="2/2"),
                elm.IcPin(name="IN_N", side="left", slot="1/2"),
                elm.IcPin(name="OUT_P", side="right", slot="2/2"),
                elm.IcPin(name="OUT_N", side="right", slot="1/2"),
            ],
            size=(2.0, 2.0),
        )
        .theta(0)
        .at(P(6.2, 0))
        .label("DUT", loc="center")
    )
    for n in ("IN_P", "IN_N", "OUT_P", "OUT_N"):
        pin(chk, "dut", dut, n)
    line(d, chk, "mi1", m_in.OUT_P, dut.IN_P)
    line(d, chk, "mi2", m_in.OUT_N, dut.IN_N)

    m_out = meter(P(9.8, 0), "功率计\n输出侧")
    line(d, chk, "mo1", dut.OUT_P, m_out.IN_P)
    line(d, chk, "mo2", dut.OUT_N, m_out.IN_N)

    load = d.add(
        elm.ResistorIEC()
        .at(P(m_out.OUT_N.x + 1.5, m_out.OUT_N.y))
        .to(P(m_out.OUT_P.x + 1.5, m_out.OUT_P.y))
        .label("电子负载", loc="right")
    )
    pin(chk, "load", load, "start")
    pin(chk, "load", load, "end")
    line(d, chk, "ml1", m_out.OUT_P, load.end)
    line(d, chk, "ml2", m_out.OUT_N, load.start)

    d.add(elm.Label().at(P(m_in.center.x, m_in.center.y + 1.6)).label("Vin·Iin", color=ACCENT))
    d.add(elm.Label().at(P(m_out.center.x, m_out.center.y + 1.6)).label("Vout·Iout", color=ACCENT))
    d.add(elm.Label().at(P(0, 3.5)).label("输入输出功率计量", loc="right"))
    save(d, "efficiency")
    return chk


def draw_dynamic_response() -> NetCheck:
    """Rails DUT→load; Cout; probe on rails; sync load→scope trigger (not DUT)."""
    chk = NetCheck()
    d = schemdraw.Drawing()
    style(d)

    src = d.add(
        elm.Ic(
            pins=[
                elm.IcPin(name="P", side="right", slot="2/2"),
                elm.IcPin(name="N", side="right", slot="1/2"),
            ],
            size=(2.2, 2.0),
        ).label("被测电源", loc="center")
    )
    pin(chk, "src", src, "P")
    pin(chk, "src", src, "N")

    load = d.add(
        elm.Ic(
            pins=[
                elm.IcPin(name="P", side="left", slot="2/2"),
                elm.IcPin(name="N", side="left", slot="1/2"),
                elm.IcPin(name="TRIG", side="bottom", slot="1/1"),
            ],
            size=(2.2, 2.0),
        )
        .at(P(9.2, 0))
        .label("电子负载", loc="center")
    )
    pin(chk, "load", load, "P")
    pin(chk, "load", load, "N")
    pin(chk, "load", load, "TRIG")

    # Continuous rails
    line(d, chk, "rail+", src.P, load.P)
    line(d, chk, "rail-", src.N, load.N)

    assert src.P.y > src.N.y, "Vout+ must be above Vout−"
    cx = (src.P.x + load.P.x) / 2 - 0.6
    cout = d.add(
        elm.Capacitor()
        .at(P(cx, src.N.y))
        .to(P(cx, src.P.y))
        .label("Cout", loc="bottom")
    )
    pin(chk, "cout", cout, "start")
    pin(chk, "cout", cout, "end")
    chk.add_joint(P(cx, src.N.y))
    chk.add_joint(P(cx, src.P.y))

    tip, ref = P(cx + 1.5, src.P.y), P(cx + 1.5, src.N.y)
    line(d, chk, "pr+", P(cx, src.P.y), tip, color=ACCENT)
    line(d, chk, "pr-", P(cx, src.N.y), ref, color=ACCENT)
    chk.add_joint(tip)
    chk.add_joint(ref)
    d.add(elm.Label().at(tip).label("Vout+", loc="right", color=ACCENT))
    d.add(elm.Label().at(ref).label("Vout−", loc="right", color=ACCENT))

    scope = d.add(
        elm.Ic(
            pins=[elm.IcPin(name="TRIG_IN", side="top", slot="1/1")],
            size=(2.0, 1.1),
        )
        .at(P(load.center.x - 1.0, -3.4))
        .label("示波器触发输入", loc="center")
    )
    pin(chk, "scope", scope, "TRIG_IN")
    line(d, chk, "sync", load.TRIG, scope.TRIG_IN, ls="--", color=ACCENT)
    d.add(
        elm.Label()
        .at(P(load.TRIG.x - 1.4, (load.TRIG.y + scope.TRIG_IN.y) / 2))
        .label("同步", color=ACCENT)
    )

    d.add(elm.Label().at(P(0, 2.9)).label("动态负载电压测点", loc="right"))
    save(d, "dynamic-response")
    return chk


def draw_ocp() -> NetCheck:
    """Both conductors; Id in + leg; Vout probes on output terminals."""
    chk = NetCheck()
    d = schemdraw.Drawing()
    style(d)

    src = d.add(
        elm.Ic(
            pins=[
                elm.IcPin(name="P", side="right", slot="2/2"),
                elm.IcPin(name="N", side="right", slot="1/2"),
            ],
            size=(1.7, 1.7),
        ).label("源", loc="center")
    )
    pin(chk, "src", src, "P")
    pin(chk, "src", src, "N")

    dut = d.add(
        elm.Ic(
            pins=[
                elm.IcPin(name="IN_P", side="left", slot="2/2"),
                elm.IcPin(name="IN_N", side="left", slot="1/2"),
                elm.IcPin(name="OUT_P", side="right", slot="2/2"),
                elm.IcPin(name="OUT_N", side="right", slot="1/2"),
                elm.IcPin(name="FAULT", side="top", slot="1/1"),
            ],
            size=(2.1, 1.9),
        )
        .at(P(3.6, 0))
        .label("DUT", loc="center")
    )
    for n in ("IN_P", "IN_N", "OUT_P", "OUT_N", "FAULT"):
        pin(chk, "dut", dut, n)
    line(d, chk, "sp", src.P, dut.IN_P)
    line(d, chk, "sn", src.N, dut.IN_N)

    sense = d.add(elm.Resistor().at(dut.OUT_P).right().label("Id", loc="top", color=ACCENT))
    pin(chk, "id", sense, "start")
    pin(chk, "id", sense, "end")

    load = d.add(
        elm.Ic(
            pins=[
                elm.IcPin(name="P", side="left", slot="2/2"),
                elm.IcPin(name="N", side="left", slot="1/2"),
            ],
            size=(2.1, 1.7),
        )
        .at(P(sense.end.x + 2.4, 0))
        .label("可编程负载", loc="center")
    )
    pin(chk, "load", load, "P")
    pin(chk, "load", load, "N")
    line(d, chk, "id_l", sense.end, load.P)
    line(d, chk, "ret", dut.OUT_N, load.N)

    tip = P(dut.OUT_P.x + 0.9, dut.OUT_P.y + 1.3)
    ref = P(dut.OUT_N.x + 0.9, dut.OUT_N.y - 1.3)
    line(d, chk, "vp", dut.OUT_P, tip, color=ACCENT)
    line(d, chk, "vn", dut.OUT_N, ref, color=ACCENT)
    chk.add_joint(tip)
    chk.add_joint(ref)
    d.add(elm.Label().at(tip).label("Vout+", loc="right", color=ACCENT))
    d.add(elm.Label().at(ref).label("Vout−", loc="right", color=ACCENT))

    fault = P(dut.FAULT.x, dut.FAULT.y + 1.0)
    line(d, chk, "fault", dut.FAULT, fault, color=ACCENT)
    chk.add_joint(fault)
    d.add(elm.Label().at(fault).label("故障旗标", loc="top", color=ACCENT))

    d.add(elm.Label().at(P(0, 3.1)).label("过流保护传感与监测", loc="right"))
    save(d, "ocp")
    return chk


def draw_hipot() -> NetCheck:
    chk = NetCheck()
    d = schemdraw.Drawing()
    style(d)

    # Primary bar + stubs BELOW labels
    prim_l, prim_r = P(1.0, 3.2), P(4.0, 3.2)
    line(d, chk, "prim_bar", prim_l, prim_r, lw=2.4)
    chk.add_joint(prim_l)
    chk.add_joint(prim_r)
    for i, x in enumerate([1.4, 2.5, 3.6]):
        a, b = P(x, 2.2), P(x, 3.2)
        line(d, chk, f"pt{i}", a, b)
        chk.add_joint(a)
        chk.add_joint(b)
        d.add(elm.Dot().at(a))
    d.add(elm.Label().at(P(2.5, 3.85)).label("短接点A", color=ACCENT))
    d.add(elm.Label().at(P(2.5, 1.55)).label("初级侧端子短接"))

    sec_l, sec_r = P(7.0, 3.2), P(10.0, 3.2)
    line(d, chk, "sec_bar", sec_l, sec_r, lw=2.4)
    chk.add_joint(sec_l)
    chk.add_joint(sec_r)
    for i, x in enumerate([7.4, 8.5, 9.6]):
        a, b = P(x, 2.2), P(x, 3.2)
        line(d, chk, f"st{i}", a, b)
        chk.add_joint(a)
        chk.add_joint(b)
        d.add(elm.Dot().at(a))
    d.add(elm.Label().at(P(8.5, 3.85)).label("短接点B", color=ACCENT))
    d.add(elm.Label().at(P(8.5, 1.55)).label("次级侧端子短接"))

    # Isolation barrier (away from leads)
    d.add(elm.Line().at(P(5.35, 1.0)).to(P(5.35, 4.4)).linestyle("--").color(MUTED))
    d.add(elm.Line().at(P(5.6, 1.0)).to(P(5.6, 4.4)).linestyle("--").color(MUTED))
    d.add(elm.Label().at(P(5.45, 4.85)).label("隔离", color=ACCENT))

    tester = d.add(
        elm.Ic(
            pins=[
                elm.IcPin(name="HV", side="top", slot="1/2"),
                elm.IcPin(name="RET", side="top", slot="2/2"),
            ],
            size=(2.6, 1.3),
        )
        .at(P(4.2, -0.5))
        .label("耐压仪", loc="center")
    )
    pin(chk, "t", tester, "HV")
    pin(chk, "t", tester, "RET")

    # Leads end clearly ON each bar midpoint (not past, not through labels)
    a_mid, b_mid = P(2.5, 3.2), P(8.5, 3.2)
    chk.add_joint(a_mid)
    chk.add_joint(b_mid)
    line(d, chk, "hv", tester.HV, a_mid, color=ACCENT)
    line(d, chk, "ret", tester.RET, b_mid, color=ACCENT)
    d.add(elm.Dot().at(a_mid).color(ACCENT))
    d.add(elm.Dot().at(b_mid).color(ACCENT))
    d.add(elm.Label().at(P(tester.HV.x - 0.8, tester.HV.y + 0.35)).label("HV", color=ACCENT))
    d.add(elm.Label().at(P(tester.RET.x + 0.8, tester.RET.y + 0.35)).label("RETURN", color=ACCENT))

    d.add(elm.Label().at(P(0.2, 5.4)).label("耐压隔离与端子短接", loc="right"))
    save(d, "hipot")
    return chk


def draw_thermal() -> NetCheck:
    """Location labels only; all leads to recorder."""
    chk = NetCheck()
    d = schemdraw.Drawing()
    style(d)

    d.add(elm.Rect(w=5.0, h=3.0).at(P(2.8, 2.2)).label("被测物", loc="center"))
    loc_die = P(1.6, 3.2)
    loc_case = P(4.0, 3.2)
    loc_sink = P(2.8, 1.3)
    for p, lab in (
        (loc_die, "结温点"),
        (loc_case, "壳温点"),
        (loc_sink, "散热片点"),
    ):
        d.add(elm.Dot().at(p).color(ACCENT))
        chk.add_joint(p)
        d.add(elm.Label().at(p).label(lab, loc="top" if p is not loc_sink else "bottom", color=ACCENT))

    rec = d.add(
        elm.Ic(
            pins=[
                elm.IcPin(name="CH1", side="top", slot="1/3"),
                elm.IcPin(name="CH2", side="top", slot="2/3"),
                elm.IcPin(name="CH3", side="top", slot="3/3"),
            ],
            size=(3.4, 1.4),
        )
        .at(P(2.1, -1.6))
        .label("数据记录仪", loc="center")
    )
    pin(chk, "r", rec, "CH1")
    pin(chk, "r", rec, "CH2")
    pin(chk, "r", rec, "CH3")

    line(d, chk, "t1", loc_die, rec.CH1, color=ACCENT)
    line(d, chk, "t2", loc_case, rec.CH2, color=ACCENT)
    line(d, chk, "t3", loc_sink, rec.CH3, color=ACCENT)

    d.add(elm.Label().at(P(0, 4.8)).label("测温点布置", loc="right"))
    d.add(elm.Label().at(P(7.2, 0.2)).label("引线远离开关节点", loc="left"))
    save(d, "thermal-rise")
    return chk


GENERATORS = {
    "double-pulse": draw_double_pulse,
    "gate-drive": draw_gate_drive,
    "voltage-ripple": draw_voltage_ripple,
    "current-ripple": draw_current_ripple,
    "switching-spike": draw_switching_spike,
    "efficiency": draw_efficiency,
    "dynamic-response": draw_dynamic_response,
    "ocp": draw_ocp,
    "hipot": draw_hipot,
    "thermal-rise": draw_thermal,
}


def main() -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    failures: dict[str, list[str]] = {}
    for name, fn in GENERATORS.items():
        print(f"== {name} ==")
        try:
            chk = fn()
            bad = chk.validate()
            if bad:
                failures[name] = bad
                print("  PIN CHECK FAIL:")
                for b in bad:
                    print("   ", b)
            else:
                print(f"  pin check OK  ({len(chk.pins)} pins, {len(chk.wire_ends)//2} wires)")
        except Exception as e:
            failures[name] = [f"exception: {e}"]
            print("  EXCEPTION", e)
            import traceback

            traceback.print_exc()
    if failures:
        print("\nFAILED:", ", ".join(failures))
        return 1
    print("\nAll schematics →", OUT_DIR)
    return 0


if __name__ == "__main__":
    sys.exit(main())
