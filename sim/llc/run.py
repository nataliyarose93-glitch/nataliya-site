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
    """Leg A voltage and tank current through one long dead time, for round 1."""
    p, t, c = run(**kw)
    T = 1 / p["f"]
    off = T / 2 - p["td"]
    ns = np.arange(0, p["td"] * 1e9 - 5, 10)
    pick = lambda k: [round(float(np.interp(off + x * 1e-9, t, c[k])), 3) for x in ns]
    vcr = float(np.interp(off, t, c["x"] - c["p"]))
    return dict(name=name, params=p, vcr_off=vcr, ns=ns.tolist(), v=pick("a"), i=pick("i"))


if __name__ == "__main__":
    points = []
    for load in (0.1, 0.2, 0.5, 1.0):
        for f in (60e3, 70e3, 80e3, 90e3, 100e3, 120e3, 140e3, 160e3):
            points.append(dict(load=load, f=f))
    with ThreadPoolExecutor(os.cpu_count()) as ex:
        res = list(ex.map(lambda k: measure(**k), points))
    out = dict(n=N, cnode=CNODE, points=res)
    Path(HERE, "reference.json").write_text(json.dumps(out, indent=1))
    for r in res:
        q = r["params"]
        print(q["load"], q["f"] / 1e3, *(f"{k}={v if v is None else round(v,2)}" for k, v in r.items() if k != "params"))
