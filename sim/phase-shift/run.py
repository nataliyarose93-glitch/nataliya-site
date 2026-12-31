"""ngspice reference for the phase-shifted full bridge game.

    python3 sim/phase-shift/run.py        # needs ngspice and numpy

The circuit as the game draws it: two legs with ideal switches, their diodes and linear output capacitance,
a coil in series with the primary, a centre-tapped rectifier, an output coil, a capacitor and a load. Each
switch is driven through its own dead time; nothing about the swing is assumed. All parts are generic.
"""
import json
import os
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
F = 100e3
T = 1 / F
N, LM, LO, CNODE = 5.0, 500e-6, 12e-6, 1.6e-9
R_FULL = 48.0**2 / 3000

# Every connection of the circuit in the drawing. `sim/full-bridge/board.test.ts` compares the two.
NETLIST = [
    ["bus", "bus", "0"],
    ["s1", "bus", "a"], ["s2", "a", "0"], ["s3", "bus", "b"], ["s4", "b", "0"],
    ["d1", "a", "bus"], ["d2", "0", "a"], ["d3", "b", "bus"], ["d4", "0", "b"],
    ["seriesCoil", "a", "p"], ["primary", "p", "b"],
    ["upperHalf", "x", "ct"], ["lowerHalf", "ct", "y"], ["upperDiode", "x", "k"], ["lowerDiode", "y", "k"],
    ["coil", "k", "out"], ["capacitor", "out", "ct"], ["load", "out", "ct"],
]


def deck(p, start):
    """Lp is what the primary winding takes for itself; Eu, El and Bp make an ideal transformer around it."""
    on = T / 2 - p["dead"] - 2e-9
    late = p["shift"] * T / 2
    r = R_FULL / p["load"]
    # t = 0 is the lower left switch opening; the right leg changes over `late` after the left one.
    gate = lambda name, delay: f"V{name} {name} 0 PULSE(0 1 {delay % T} 1n 1n {on} {T})"
    text = f"""* phase-shifted full bridge with a centre tap
Vb bus 0 {p["vbus"]}
S1 bus a g1 0 smod
S2 a 0 g2 0 smod
S3 bus b g3 0 smod
S4 b 0 g4 0 smod
D1 a bus body
D2 0 a body
D3 b bus body
D4 0 b body
C1 bus a {CNODE / 2}
C2 a 0 {CNODE / 2}
C3 bus b {CNODE / 2}
C4 b 0 {CNODE / 2}
Ls a p {p["series"]}
Lp p b {LM}
Eu x ct p b {1 / N}
El ct y p b {1 / N}
Bp p b I=-(i(Eu)+i(El))/{N}
Rx x ct 1meg
Ry y ct 1meg
D5 x k rect
D6 y k rect
Lo k out {LO} IC={p["volts"] / r}
Co out ct 100u IC={p["volts"]}
Rl out ct {r}
Rref ct 0 1meg
{gate("g1", p["dead"])}
{gate("g2", T / 2 + p["dead"])}
{gate("g3", late + p["dead"])}
{gate("g4", late + T / 2 + p["dead"])}
.model smod SW(Ron=5m Roff=10meg Vt=0.5 Vh=0.05)
.model body D(Is=1e-9 N=0.2 Rs=5m)
.model rect D(Is=5e-14 N=1 Rs=1m Cjo=50p)
.options method=gear reltol=1e-3 abstol=1e-5 vntol=1e-3 itl4=300 gmin=1e-9 cshunt=1e-13
.tran 4n {start + T} {start} 4n UIC
.control
run
linearize v(a) v(b) i(Ls) i(Lp) v(p) i(Lo) v(out) v(ct)
let vp = v(p)-v(b)
let vo = v(out)-v(ct)
wrdata out.txt v(a) v(b) i(Ls) i(Lp) vp i(Lo) vo
quit
.endc
.end
"""
    names = dict(bus="Vb", s1="S1", s2="S2", s3="S3", s4="S4", d1="D1", d2="D2", d3="D3", d4="D4", seriesCoil="Ls", primary="Lp",
                 upperHalf="Eu", lowerHalf="El", upperDiode="D5", lowerDiode="D6", coil="Lo", capacitor="Co", load="Rl")
    lines = {l.split()[0]: l.split()[1:3] for l in text.splitlines() if len(l.split()) > 2}
    for part, *nets in NETLIST:
        assert lines[names[part]] == nets, part
    return text


def period(p):
    """One settled period at even steps, closer together while a leg is open, from the lower left switch opening."""
    p = {"vbus": 400.0, "load": 1.0, "dead": 150e-9, "series": 10e-6, "volts": 48.0, **p}
    # Long enough for the output filter to settle, whatever it starts from.
    start = int(max(3e-3, 8 * 100e-6 * R_FULL / p["load"]) * F) * T
    with tempfile.TemporaryDirectory() as d:
        Path(d, "deck.cir").write_text(deck(p, start))
        r = subprocess.run(["ngspice", "-b", "deck.cir"], cwd=d, capture_output=True, text=True)
        if not Path(d, "out.txt").exists():
            raise RuntimeError(r.stdout[-1500:] + r.stderr[-1500:])
        m = np.loadtxt(Path(d, "out.txt"))
    t = m[:, 0] - m[0, 0]
    late = p["shift"] * T / 2
    inside = [p["dead"] * k / 10 for k in range(1, 10)]
    half = sorted(inside + [late + x for x in inside]
                  + [p["dead"] + 6e-9 + (late - p["dead"] - 12e-9) * k / 14 for k in range(15)]
                  + [late + p["dead"] + 6e-9 + (T / 2 - late - p["dead"] - 12e-9) * k / 8 for k in range(9)])
    ts = half + [T / 2 + x for x in half]
    pick = lambda i, places=2: [round(float(np.interp(x, t, m[:, 2 * i + 1])), places) for x in ts]
    at = lambda i, when: float(np.interp(when, t, m[:, 2 * i + 1]))
    return dict(params=p, volts=float(m[:, 13].mean()), ns=[round(x * 1e9, 2) for x in ts],
                left=pick(0), right=pick(1), i=pick(2), im=pick(3), vp=pick(4), out=pick(5),
                left_over=p["vbus"] - at(0, p["dead"] - 2e-9), right_over=p["vbus"] - at(1, late + p["dead"] - 2e-9))


def tries():
    """Shifts and loads all over the range, then dead times around the edges of soft switching."""
    for shift in (0.15, 0.3, 0.5, 0.7, 0.85, 0.95):
        for load in (0.25, 0.6, 1.0):
            yield dict(shift=shift, load=load, volts=60 * shift)
    for shift, load, series in ((0.663, 0.3, 10), (0.672, 0.4, 10), (0.683, 0.5, 10), (0.745, 1.0, 10), (0.661, 0.7, 5), (0.733, 0.4, 20)):
        for dead in (40, 80, 110, 140, 170, 200, 240, 300, 380):
            yield dict(shift=shift, load=load, series=series * 1e-6, dead=dead * 1e-9)
    for vbus, shift, load, series in ((320, 0.93, 1.0, 10), (340, 0.88, 1.0, 12), (370, 0.9, 1.0, 20), (310, 0.9, 1.0, 6), (400, 0.68, 0.25, 26), (400, 0.665, 0.6, 7)):
        for dead in (90, 180):
            yield dict(vbus=vbus, shift=shift, load=load, series=series * 1e-6, dead=dead * 1e-9)


if __name__ == "__main__":
    with ThreadPoolExecutor(os.cpu_count()) as ex:
        periods = list(ex.map(period, tries()))
    HERE.joinpath("reference.json").write_text(json.dumps(dict(periods=periods, netlist=NETLIST)) + "\n")
    print(len(periods), "periods")
