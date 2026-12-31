"""ngspice reference for the level 1 game: a small synchronous buck feeding a lamp, and a linear supply beside it.

Writes `reference.json`, which the unit tests compare with
`src/games/how-smps-works/physics.ts`.

    python3 sim/how-smps-works/run.py        # needs ngspice and numpy

Generic values only. The two MOSFETs are a made-up 30 V logic-level part, not a product.
"""
import json
import os
import re
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
L, C, R = 22e-6, 22e-6, 5.0
BASE = dict(vin=12.0, duty=0.5, f=200e3)
# The level 4 game changes the inductor; see sim/mosfet-pwm/run.py.

# Names the drawings use for the parts of the netlists. The gate drive is not drawn.
PARTS = dict(Vin="battery", M1="upper", M2="lower", L1="coil", C1="capacitor", Q1="pass", Rlamp="load")


def connections(deck):
    """Part, first end, second end. A transistor's ends are drain and source, or collector and emitter."""
    lines = [line.split() for line in deck.splitlines()]
    return [(PARTS[w[0]], w[1], w[3] if w[0][0] in "MQ" else w[2]) for w in lines if w and w[0] in PARTS]


def netlist(p, tstop, tsave):
    t = 1 / p["f"]
    edge, dead = 5e-9, 15e-9
    on = p["duty"] * t - edge
    low = t - p["duty"] * t - 2 * dead - edge
    v0 = p["vin"] * p["duty"]
    return f"""* synchronous buck: in -> M1 -> sw -> L -> out, M2 from sw to ground
Vin in 0 {p['vin']}
* drain gate source; body diodes point from source to drain inside the model
M1 in g1 sw nfet
M2 sw g2 0 nfet
Vg1 d1 sw PULSE(0 5 0 {edge} {edge} {on} {t})
Rg1 d1 g1 8
Vg2 d2 0 PULSE(0 5 {p['duty'] * t + dead} {edge} {edge} {low} {t})
Rg2 d2 g2 4
L1 sw out {p.get('l', L)} IC={v0 / R}
C1 out 0 {C} IC={v0}
Rlamp out 0 {R}
.model nfet VDMOS(NCHAN VTO=1.6 KP=25 RD=20m RS=5m RG=1 RDS=1e7 CGS=350p CGDMAX=250p CGDMIN=40p A=0.6 CJO=150p IS=1e-12 RB=10m TT=5n)
.options method=gear reltol=1e-3
.tran {min(2e-9, t / 500)} {tstop} {tsave} 4n UIC
.control
run
let pt = v(in,sw)*i(Vin)*(-1)
wrdata OUT v(out) v(sw) i(L1) i(Vin) v(in)
quit
.endc
.end
"""


def linear_netlist(vin, volts):
    return f"""* linear supply: one transistor between the battery and the lamp, held at the wanted output
Vin in 0 {vin}
Q1 in b out npn
Bdrive b 0 V = max(0, min(V(in), 1e4 * ({volts} - V(out))))
Rlamp out 0 {R}
.model npn NPN(IS=1e-14 BF=200)
.control
op
print v(out) i(Vin)
quit
.endc
.end
"""


def run_linear(vin, volts):
    with tempfile.TemporaryDirectory() as d:
        Path(d, "deck.cir").write_text(linear_netlist(vin, volts))
        r = subprocess.run(["ngspice", "-b", "deck.cir"], cwd=d, capture_output=True, text=True)
    vout, i_in = (float(re.search(rf"^{re.escape(name)} = (\S+)", r.stdout, re.M)[1]) for name in ("v(out)", "i(vin)"))
    return dict(vin=vin, volts=volts, vout=vout, loss=(vin - vout) * -i_in)


def run(**kw):
    p = {**BASE, **kw}
    t = 1 / p["f"]
    cycles = int(np.ceil(1.2e-3 / t))
    tsave = cycles * t
    with tempfile.TemporaryDirectory() as d:
        Path(d, "deck.cir").write_text(netlist(p, tsave + 4 * t, tsave).replace("OUT", "out.txt"))
        r = subprocess.run(["ngspice", "-b", "deck.cir"], cwd=d, capture_output=True, text=True)
        if not Path(d, "out.txt").exists():
            raise RuntimeError(r.stdout[-1500:] + r.stderr[-1500:])
        m = np.loadtxt(Path(d, "out.txt"))
    tt, out, sw, coil, i_in = m[:, 0], m[:, 1], m[:, 3], m[:, 5], -m[:, 7]
    span = tt[-1] - tt[0]
    mean = lambda y: float(np.trapezoid(y, tt) / span) if hasattr(np, "trapezoid") else float(np.trapz(y, tt) / span)
    on = sw > p["vin"] / 2
    # The middle of each stretch, clear of the edges.
    steady = np.array([np.all(on[max(0, k - 20):k + 21] == on[k]) for k in range(len(on))])
    heat = (p["vin"] - sw) * i_in
    return dict(
        **p,
        vout=mean(out),
        ripple=float(out.max() - out.min()),
        coil_ripple=float(coil.max() - coil.min()),
        coil_mean=mean(coil),
        on_share=mean(on * 1.0),
        node_on=float(np.median(sw[on & steady])) if on.any() else None,
        node_off=float(np.median(sw[~on & steady])) if (~on).any() else None,
        heat_on=float(np.median(heat[on & steady])) if on.any() else None,
        heat_off=float(np.median(heat[~on & steady])) if (~on).any() else None,
        upper_loss=mean((p["vin"] - sw) * i_in),
        # Everything that is not in the lamp is lost in the two switches: L and C are ideal.
        loss=p["vin"] * mean(i_in) - mean(out**2) / R,
    )


if __name__ == "__main__":
    jobs = [dict(duty=d / 100) for d in (15, 25, 40, 50, 60, 75, 85)]
    jobs += [dict(vin=v, duty=5 / v) for v in (8.0, 10.0, 15.0, 18.0)]
    jobs += [dict(duty=5 / 12, f=f * 1e3) for f in (40, 50, 70, 100, 150, 200, 300, 500, 800, 1200, 1800, 3000)]
    with ThreadPoolExecutor(os.cpu_count()) as ex:
        res = list(ex.map(lambda k: run(**k), jobs))
    linear = [run_linear(v, 5.0) for v in (8.0, 9.0, 12.0, 15.0, 18.0)]
    out = dict(
        l=L, c=C, r=R, points=res, linear=linear,
        netlist=connections(netlist(BASE, 1, 0)), linear_netlist=connections(linear_netlist(12.0, 5.0)),
    )
    Path(HERE, "reference.json").write_text(json.dumps(out, indent=1))
    for r in linear:
        print(r)
    for r in res:
        print(f"{r['vin']:5.1f} V  d={r['duty']:.3f}  f={r['f']/1e3:6.0f}k  out={r['vout']:.3f}  ideal={r['vin']*r['duty']:.3f}  ripple={r['ripple']*1e3:7.2f} mV  loss={r['loss']*1e3:6.1f} mW")
