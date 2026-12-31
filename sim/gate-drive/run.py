"""ngspice reference for the gate drive lesson game: `python3 sim/gate-drive/run.py`.

One leg of a bridge, checked pin by pin:
  Vs s 0          bus capacitor, held at one voltage
  Lp s b, Rp      stray inductance of the bus, with what damps its ringing
  M1 b g1 a       upper switch, source at the middle
  M2 a g2 0       lower switch
  IL 0 a          a coil feeds 20 A into the middle, so the lower switch takes it over and the
                  upper one is the one that must stay shut
  R1, R2          gate resistor of the player plus 3 ohm inside the chip
  V1 u1 a, V2     drivers, each referred to the source of its own switch
The body diodes are part of the VDMOS model. All values are generic, for a 650 V SiC MOSFET.
`NETLIST` is the same list for the drawing, without the wiring inductance.
"""
import json
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
COLUMNS = ["mid", "upper", "lower", "across", "bus"]

# Part, then the nodes at its two pins. Current enters a switch at its drain and a diode at its anode.
# `sim/gate-drive/board.test.ts` compares the drawing with this.
NETLIST = [
    ["bus", "b", "0"], ["load", "0", "a"], ["upper", "b", "a"], ["lower", "a", "0"],
    ["upperDiode", "a", "b"], ["lowerDiode", "0", "a"],
    ["upperDriver", "u1", "a"], ["lowerDriver", "u2", "0"],
    ["upperResistor", "u1", "g1"], ["lowerResistor", "u2", "g2"],
    ["upperGate", "g1", "a"], ["lowerGate", "g2", "0"],
]


def check_netlist(deck):
    """NETLIST is what the deck says. Drain, gate and source of a VDMOS are its first three nodes, and its diode
    points from source to drain."""
    lines = {l.split()[0]: l.split()[1:] for l in deck.splitlines() if len(l.split()) > 2}
    assert lines["Lp"][:2] == lines["Rp"][:2] == ["s", "b"]
    found = {"bus": lines["Vs"][:2], "load": lines["IL"][:2]}
    for arm, m, r, v in (("upper", "M1", "R1", "V1"), ("lower", "M2", "R2", "V2")):
        drain, gate, source = lines[m][:3]
        found |= {arm: [drain, source], f"{arm}Diode": [source, drain], f"{arm}Gate": [gate, source],
                  f"{arm}Resistor": lines[r][:2], f"{arm}Driver": lines[v][:2]}
    for part, *nets in NETLIST:
        assert ["b" if n == "s" else n for n in found.pop(part)] == nets, part
    assert not found


def leg(ohms, dead, below, wake, bus=400, loop=20e-9, wave=False):
    lead = 1e-7  # settling, cut off afterwards
    t1 = 30e-9
    t2 = t1 + dead
    t3 = t2 + 400e-9
    t4 = t3 + dead
    end = t4 + 200e-9
    e = 5e-9
    deck = f"""* hard-switched leg
Vs s 0 {bus}
Lp s b {loop}
Rp s b 30
M1 b g1 a mos
M2 a g2 0 mos
IL 0 a 20
R1 u1 g1 {ohms + 3}
R2 u2 g2 {ohms + 3}
V1 u1 a PWL(0 15 {lead + t1} 15 {lead + t1 + e} {-below} {lead + t4} {-below} {lead + t4 + e} 15)
V2 u2 0 PWL(0 {-below} {lead + t2} {-below} {lead + t2 + e} 15 {lead + t3} 15 {lead + t3 + e} {-below})
.model mos VDMOS(Vto={wake} Kp=12 Rd=60m Rs=0 Rg=0.001 Cgs=2n Cgdmax=0.25n Cgdmin=9p A=0.5 Cjo=1.1n M=0.5 Vj=0.8 Is=1e-9 N=4 Rb=20m)
.ic v(a)={bus + 1.4} v(b)={bus} v(g1)={bus + 16.4} v(g2)={-below}
.options reltol=1e-4 method=gear
.tran 0.1n {lead + end} 0 0.1n
.control
run
linearize v(a) v(g1) v(g2) v(b) i(Vs)
let vg1 = v(g1)-v(a)
let v1 = v(b)-v(a)
wrdata out.txt v(a) vg1 v(g2) v1 i(Vs)
quit
.endc
.end
"""
    check_netlist(deck)
    with tempfile.TemporaryDirectory() as d:
        Path(d, "deck.cir").write_text(deck)
        r = subprocess.run(["ngspice", "-b", "deck.cir"], cwd=d, capture_output=True, text=True, check=False)
        if not Path(d, "out.txt").exists():
            raise SystemExit(r.stdout[-2000:] + r.stderr[-2000:])
        m = np.loadtxt(Path(d, "out.txt"))
    t = m[:, 0] - lead
    m = m[t >= 0]
    t = t[t >= 0]
    v = {name: m[:, 2 * i + 1] for i, name in enumerate(COLUMNS)}
    crossed = lambda x, after, up: float(t[(t > after) & ((x > wake) if up else (x < wake))][0]) if np.any((t > after) & ((x > wake) if up else (x < wake))) else end
    first = crossed(v["lower"], t2, True) - crossed(v["upper"], t1, False)
    second = crossed(v["upper"], t4, True) - crossed(v["lower"], t3, False)
    window = (t > max(t2, crossed(v["lower"], t2, True))) & (t < t3)
    # What the bus and the coil give is heat in the leg.
    joules = np.trapezoid(-v["bus"] * bus + 20 * v["mid"], t)
    out = dict(
        ohms=ohms, dead=dead, below=below, wake=wake, bus=bus, loop=loop,
        peak=max(v["across"][t > t1].max(), v["mid"][t > t1].max()),
        bump=v["upper"][window].max(),
        dip=min(v["upper"].min(), v["lower"].min()),
        waits=[first, second],
        joules=joules,
    )
    out = {k: [float(y) for y in x] if isinstance(x, list) else float(x) for k, x in out.items()}
    if wave:
        # Terminal currents, from the top. The lower switch gets what the bus and the coil give.
        out["waves"] = []
        for start, span in ((t1, dead + 100e-9), (t3, dead + 20e-9)):
            at = np.arange(start, start + span, 5e-9)
            out["waves"].append(dict(
                t=at.round(10).tolist(), upper=np.interp(at, t, v["upper"]).round(2).tolist(), lower=np.interp(at, t, v["lower"]).round(2).tolist(),
                mid=np.interp(at, t, v["mid"]).round(1).tolist(), amps=np.interp(at, t, -v["bus"]).round(2).tolist()))
    return out


if __name__ == "__main__":
    ns = 1e-9
    cases = [(r, d * ns, 0, 3.4) for r in (4, 6, 9, 12, 14, 16, 20) for d in (120, 180)]
    cases += [(12, d * ns, 0, 3.4) for d in (40, 60, 80, 90, 100, 140, 200)]
    cases += [(12, 120 * ns, n, w) for w in (2.2, 2.5) for n in (0, 1, 2, 3, 4, 5, 7)]
    cases += [(r, 120 * ns, n, 2.2, 400, l) for l in (10e-9, 12e-9) for r in (4, 6, 8, 10, 12, 16) for n in (0, 2, 3, 4)]
    # Winners right at a limit, and the edges of round 2 at the highest bus of level 14.
    cases += [(7, 120 * ns, 2, 2.2, 400, 10e-9), (9, 120 * ns, 4, 2.2, 400, 10e-9), (8, 120 * ns, 1.5, 2.2, 400, 12e-9), (11, 120 * ns, 4, 2.2, 400, 12e-9)]
    cases += [(9, 120 * ns, 0, 3.4, 440), (14, 120 * ns, 0, 3.4, 440)]
    waves = {(4, 120 * ns, 0, 3.4), (12, 120 * ns, 0, 3.4), (20, 120 * ns, 0, 3.4), (12, 120 * ns, 0, 2.2), (12, 120 * ns, 3, 2.2), (8, 120 * ns, 3, 2.2, 400, 10e-9)}
    with ThreadPoolExecutor(8) as pool:
        runs = list(pool.map(lambda c: leg(*c, wave=c in waves), cases))
    (HERE / "reference.json").write_text(json.dumps(dict(runs=runs, netlist=NETLIST)) + "\n")
    print(len(runs), "runs")
