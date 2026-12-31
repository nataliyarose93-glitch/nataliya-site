"""ngspice reference for the LLC lesson game.

Builds one full-bridge LLC netlist, runs it at a list of operating points and writes
`reference.json`, which the unit tests compare with `src/games/llc/physics.ts`.

    python3 sim/llc/run.py        # needs ngspice and numpy

All parts are generic textbook values. Switches are ideal with a linear output capacitance,
and the rectifier has almost no forward drop (it stands in for synchronous rectification).
"""
import json
import os
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
N = 8.0
CNODE = 1.6e-9  # both switches of one leg together
BASE = dict(vbus=400.0, lr=25e-6, cr=100e-9, lm=125e-6, td=250e-9, load=1.0, f=100e3)
R_FULL = 48.0**2 / 3000


def netlist(p, tstop, tsave, step):
    t = 1 / p["f"]
    on = t / 2 - p["td"] - 2e-9
    r = R_FULL / p["load"]
    v0 = p.get("v0", 48.0)
    gate = lambda delay: f"PULSE(0 10 {delay} 1n 1n {on} {t})"
    return f"""* full-bridge LLC, node by node: bus 0 a b x p | so sr | out rtn
Vbus bus 0 {p['vbus']}
* leg A: high side bus->a, low side a->0, body diodes point up towards the bus
SAH bus a gh1 0 smod
SAL a 0 gl1 0 smod
DAH a bus dbody
DAL 0 a dbody
CAH bus a {CNODE/2}
CAL a 0 {CNODE/2}
* leg B: high side bus->b, low side b->0
SBH bus b gl1 0 smod
SBL b 0 gh1 0 smod
DBH b bus dbody
DBL 0 b dbody
CBH bus b {CNODE/2}
CBL b 0 {CNODE/2}
Vgh gh1 0 {gate(0)}
Vgl gl1 0 {gate(t/2)}
* tank: a -> Vit -> Lr -> Cr -> p, magnetising inductance p-b, primary dot at p
Vit a a1 0
Lr a1 x {p['lr']} IC=0
Cr x p {p['cr']} IC=0
Lm p b {p['lm']} IC=0
* ideal N:1 transformer, secondary dot at so
Epri p1 b so sr {N}
Vip p p1 0
Fsec sr so Vip {N}
* full-wave rectifier, output return tied to spice ground through the secondary side only
D1 so out drect
D2 sr out drect
D3 0 so drect
D4 0 sr drect
Co out 0 100u IC={v0}
RL out 0 {r}
Rl1 so 0 1meg
.model smod SW(Ron=20m Roff=10meg Vt=5 Vh=1)
.model dbody D(Is=1e-9 N=1 Rs=20m Cjo=5p)
.model drect D(Is=1e-6 N=0.05 Rs=0.5m Cjo=100p)
.options method=gear reltol=1e-3 abstol=1e-5 vntol=1e-3 itl4=200 gmin=1e-9 cshunt=1e-13
.tran {step} {tstop} {tsave} {step} UIC
.control
run
linearize v(a) v(b) i(Vit) v(out) v(x) v(p) v(gl1)
wrdata OUT v(a) v(b) i(Vit) v(out) v(x) v(p) v(gl1)
quit
.endc
.end
"""


def run(**kw):
    p = {**BASE, **kw}
    t = 1 / p["f"]
    settle = max(1.5e-3, 6 * 100e-6 * R_FULL / p["load"])
    cycles = int(settle * p["f"])
    tstop = (cycles + 2) * t
    tsave = cycles * t
    with tempfile.TemporaryDirectory() as d:
        deck = netlist(p, tstop, tsave, 4e-9).replace("OUT", "out.txt")
        Path(d, "deck.cir").write_text(deck)
        r = subprocess.run(["ngspice", "-b", "deck.cir"], cwd=d, capture_output=True, text=True)
        f = Path(d, "out.txt")
        if not f.exists():
            raise RuntimeError(r.stdout[-1500:] + r.stderr[-1500:])
        m = np.loadtxt(f)
    tt = m[:, 0] - tsave
    col = {k: m[:, 2 * i + 1] for i, k in enumerate(["a", "b", "i", "out", "x", "p", "gl"])}
    return p, tt, col


def measure(**kw):
    p, t, c = run(**kw)
    T = 1 / p["f"]
    off = T / 2 - p["td"]          # high side of leg A turns off
    on = T / 2                     # low side of leg A turns on
    one = t < T
    at = lambda name, when: float(np.interp(when, t, c[name]))
    swing = (t >= off) & (t <= on)
    zero = np.where(swing & (c["a"] < 0.02 * p["vbus"]))[0]
    return dict(
        params=p,
        vout=float(c["out"][one].mean()),
        i_off=at("i", off),
        vcr_off=at("x", off) - at("p", off),
        i_rms=float(np.sqrt((c["i"][one] ** 2).mean())),
        v_on=at("a", on - 1e-9),
        t_fall_ns=float((t[zero[0]] - off) * 1e9) if len(zero) else None,
    )


def swing(name, **kw):
    """Leg A voltage and tank current through one long dead time, long enough to see it settle."""
    p, t, c = run(**kw)
    T = 1 / p["f"]
    off = T / 2 - p["td"]
    ns = np.arange(0, p["td"] * 1e9 - 5, 10)
    pick = lambda k: [round(float(np.interp(off + x * 1e-9, t, c[k])), 3) for x in ns]
    vcr = float(np.interp(off, t, c["x"] - c["p"]))
    return dict(name=name, params=p, vcr_off=vcr, ns=ns.tolist(), v=pick("a"), i=pick("i"))


# Every connection of the circuit in the drawing. `sim/full-bridge/board.test.ts` compares the two.
NETLIST = [
    ["bus", "bus", "0"],
    ["s1", "bus", "a"], ["s2", "a", "0"], ["s3", "bus", "b"], ["s4", "b", "0"],
    ["d1", "a", "bus"], ["d2", "0", "a"], ["d3", "b", "bus"], ["d4", "0", "b"],
    ["tankCoil", "a", "m"], ["tankCapacitor", "m", "p"], ["primary", "p", "b"],
    ["upperHalf", "x", "ct"], ["lowerHalf", "ct", "y"], ["upperDiode", "x", "out"], ["lowerDiode", "y", "out"],
    ["capacitor", "out", "ct"], ["load", "out", "ct"],
]


def drawn(p, volts):
    """The circuit as the game draws it. Lp is what the primary winding takes for itself; Eu, El and Bp make an ideal
    transformer around it, and Bp is part of the same winding."""
    T = 1 / p["f"]
    on = T / 2 - p["td"] - 2e-9
    r = R_FULL / p["load"]
    settle = max(1.5e-3, 6 * 100e-6 * r)
    start = int(settle * p["f"]) * T
    deck = f"""* full-bridge LLC with a centre tap
Vb bus 0 {p["vbus"]}
S1 bus a g1 0 smod
S2 a 0 g2 0 smod
S3 bus b g2 0 smod
S4 b 0 g1 0 smod
D1 a bus body
D2 0 a body
D3 b bus body
D4 0 b body
C1 bus a {CNODE / 2}
C2 a 0 {CNODE / 2}
C3 bus b {CNODE / 2}
C4 b 0 {CNODE / 2}
Lr a m {p["lr"]}
Cr m p {p["cr"]}
Lp p b {p["lm"]}
Eu x ct p b {1 / N}
El ct y p b {1 / N}
Bp p b I=-(i(Eu)+i(El))/{N}
Rx x ct 1meg
Ry y ct 1meg
D5 x out rect
D6 y out rect
Co out ct 100u IC={volts}
Rl out ct {r}
Rref ct 0 1meg
V1 g1 0 PULSE(0 1 0 1n 1n {on} {T})
V2 g2 0 PULSE(0 1 {T / 2} 1n 1n {on} {T})
.model smod SW(Ron=20m Roff=10meg Vt=0.5 Vh=0.05)
.model body D(Is=1e-9 N=1 Rs=20m Cjo=5p)
.model rect D(Is=1e-6 N=0.05 Rs=0.5m Cjo=100p)
.options method=gear reltol=1e-3 abstol=1e-5 vntol=1e-3 itl4=200 gmin=1e-9 cshunt=1e-13
.tran 4n {start + T} {start} 4n UIC
.control
run
linearize v(a) v(b) i(Lr) i(Lp) i(Eu) i(El) v(out) v(ct)
let vo = v(out)-v(ct)
let up = -i(Eu)
let lo = i(El)
wrdata out.txt v(a) v(b) i(Lr) i(Lp) up lo vo
quit
.endc
.end
"""
    names = dict(bus="Vb", s1="S1", s2="S2", s3="S3", s4="S4", d1="D1", d2="D2", d3="D3", d4="D4", tankCoil="Lr", tankCapacitor="Cr", primary="Lp",
                 upperHalf="Eu", lowerHalf="El", upperDiode="D5", lowerDiode="D6", capacitor="Co", load="Rl")
    lines = {l.split()[0]: l.split()[1:3] for l in deck.splitlines() if len(l.split()) > 2}
    for part, *nets in NETLIST:
        assert lines[names[part]] == nets, part
    return deck


def period(volts=48.0, **kw):
    """One period of the drawn circuit, at even steps and closer together in the gaps, from S1 closing."""
    p = {**BASE, **kw}
    T = 1 / p["f"]
    on = T / 2 - p["td"]
    with tempfile.TemporaryDirectory() as d:
        Path(d, "deck.cir").write_text(drawn(p, volts))
        r = subprocess.run(["ngspice", "-b", "deck.cir"], cwd=d, capture_output=True, text=True)
        if not Path(d, "out.txt").exists():
            raise RuntimeError(r.stdout[-1500:] + r.stderr[-1500:])
        m = np.loadtxt(Path(d, "out.txt"))
    t = m[:, 0] - m[0, 0]
    # Away from the edges, where the two could disagree over a nanosecond.
    half = [on * k / 20 + 4e-9 for k in range(20)] + [on + p["td"] * k / 10 for k in range(1, 10)]
    ts = half + [T / 2 + x for x in half]
    pick = lambda i: [round(float(np.interp(x, t, m[:, 2 * i + 1])), 2) for x in ts]
    return dict(params=p, volts=float(m[:, 13].mean()), ns=[round(x * 1e9, 2) for x in ts],
                a=pick(0), b=pick(1), ir=pick(2), im=pick(3), upper=pick(4), lower=pick(5))


# Operating points the game can show: the normal tank, the edge of soft switching at a low bus,
# and designs over a wide range, each near the frequency its controller picks.
GRID = [dict(load=l, f=f * 1e3) for l in (0.1, 0.2, 0.5, 1.0) for f in (60, 70, 80, 90, 100, 120, 140, 160)]
EDGE = [
    dict(vbus=v, load=l, f=f * 1e3)
    for v, l in ((280.0, 1.3), (340.0, 1.3), (340.0, 1.0), (400.0, 1.0))
    for f in (46, 49, 52, 55, 58, 61, 64, 68, 72)
]
DESIGNS = [
    dict(lr=lr * 1e-6, cr=cr * 1e-9, lm=lm * 1e-6, vbus=v, load=l, f=f * 1e3)
    for lr, cr, lm, fs in (
        (25, 47, 125, (150, 150, 119, 150)),
        (25, 82, 125, (120, 144, 90, 119)),
        (25, 220, 125, (75, 90, 75, 75)),
        (25, 100, 60, (105, 115, 91, 105)),
        (25, 100, 180, (111, 150, 76, 110)),
        (25, 100, 500, (117, 150, 75, 115)),
        (50, 60, 140, (96, 105, 81, 96)),
        (60, 50, 170, (96, 105, 81, 96)),
        (60, 50, 400, (99, 115, 72, 98)),
    )
    for (v, l), f in zip(((400.0, 1.0), (420.0, 0.1), (340.0, 1.0), (400.0, 1.3)), fs)
]
# What the finished game shows beyond that: the end of the outage, and its capacitors at a 300 V bus.
GAME = [dict(vbus=268.0, f=f * 1e3) for f in (50, 56, 60, 63, 67, 75)] + [
    dict(vbus=300.0, cr=cr * 1e-9, f=f * 1e3) for cr, f in ((68, 85), (82, 78), (90, 75), (120, 75))
]
# Dead-time swings. The switch stays on for exactly half a resonant period.
SWINGS = [(125, 150), (125, 500), (125, 1100), (350, 350), (350, 800), (600, 500), (600, 800)]


# Whole periods that the game draws: round 1 from end to end, then the settings of its tasks, right and wrong.
PERIODS = [dict(f=f * 1e3) for f in (110, 90, 70, 60, 50, 46)] + [
    dict(vbus=v, load=l, cr=cr * 1e-9, f=f * 1e3)
    for v, l, cr, f in (
        (300, 1, 100, 70), (300, 1, 100, 43), (300, 1, 56, 70), (300, 1, 56, 94), (300, 1, 68, 70), (300, 1, 68, 85),
        (250, 1, 100, 110), (250, 1, 100, 60), (250, 1, 100, 49), (255, 1, 125, 53), (235, 1, 166, 45), (235, 1, 100, 61),
        (340, 1, 100, 82), (420, 0.1, 100, 131), (420, 0.1, 56, 173), (340, 1, 180, 61), (420, 0.1, 180, 98),
    )
]


def try_measure(point):
    try:
        return measure(**point)
    except RuntimeError as e:
        print("no result", point, str(e)[-200:])


if __name__ == "__main__":
    half = np.pi * np.sqrt(BASE["lr"] * BASE["cr"])
    with ThreadPoolExecutor(os.cpu_count()) as ex:
        points = [r for r in ex.map(try_measure, GRID + EDGE + DESIGNS + GAME) if r]
        swings = list(ex.map(
            lambda s: swing(f"{s[0]} uH, {s[1]} ns", lm=s[0] * 1e-6, td=s[1] * 1e-9, f=0.5 / (half + s[1] * 1e-9)),
            SWINGS,
        ))
        periods = list(ex.map(lambda p: period(**p), PERIODS))
    Path(HERE, "reference.json").write_text(
        json.dumps(dict(n=N, cnode=CNODE, points=points, swings=swings, periods=periods, netlist=NETLIST)) + "\n"
    )
    print(len(points), "points,", len(swings), "swings,", len(periods), "periods")
