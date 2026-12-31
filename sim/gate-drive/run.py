"""ngspice reference for the gate drive lesson game: `python3 sim/gate-drive/run.py`.

One leg of a bridge on 400 V, checked pin by pin:
  Vs s 0          bus
  Lp s b, Rp      stray inductance of the bus, with what damps its ringing
  M1 b g1 a       upper switch, source at the middle
  M2 a g2 0       lower switch
  IL s a          the load feeds 20 A into the middle, so the lower switch takes it over and the
                  upper one is the one that must stay shut
  R1, R2          gate resistor of the player plus 3 ohm inside the chip
  V1 u1 a, V2     drivers, each referred to the source of its own switch
The body diodes are part of the VDMOS model. All values are generic, for a 650 V SiC MOSFET.
"""
import json
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
COLUMNS = ["mid", "upper", "lower", "across", "bus"]


def leg(ohms, dead, below, wake):
    lead = 1e-7  # settling, cut off afterwards
    t1 = 30e-9
    t2 = t1 + dead
    t3 = t2 + 400e-9
    t4 = t3 + dead
    end = t4 + 200e-9
    e = 5e-9
    deck = f"""* hard-switched leg
Vs s 0 400
Lp s b 20n
Rp s b 30
M1 b g1 a mos
M2 a g2 0 mos
IL s a 20
R1 u1 g1 {ohms + 3}
R2 u2 g2 {ohms + 3}
V1 u1 a PWL(0 15 {lead + t1} 15 {lead + t1 + e} {-below} {lead + t4} {-below} {lead + t4 + e} 15)
V2 u2 0 PWL(0 {-below} {lead + t2} {-below} {lead + t2 + e} 15 {lead + t3} 15 {lead + t3 + e} {-below})
.model mos VDMOS(Vto={wake} Kp=12 Rd=60m Rs=0 Rg=0.001 Cgs=2n Cgdmax=0.25n Cgdmin=9p A=0.5 Cjo=1.1n M=0.5 Vj=0.8 Is=1e-9 N=4 Rb=20m)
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
    # Everything the bus gives, less what the load takes, is heat in the leg.
    joules = np.trapezoid(-v["bus"] * 400 - 20 * (400 - v["mid"]), t)
    out = dict(
        ohms=ohms, dead=dead, below=below, wake=wake,
        peak=max(v["across"][t > t1].max(), v["mid"][t > t1].max()),
        bump=v["upper"][window].max(),
        dip=min(v["upper"].min(), v["lower"].min()),
        apart=min(first, second),
        joules=joules,
        bus_amps=(-v["bus"]).max(),
    )
    return {k: float(x) for k, x in out.items()}


if __name__ == "__main__":
    cases = [(r, d * 1e-9, 0, 3.4) for r in (4, 6, 10, 16, 24, 40) for d in (60, 120, 200, 350)]
    cases += [(r, d * 1e-9, n, 2.2) for r in (6, 12, 18) for d in (60, 120, 200) for n in (0, 2, 4, 7)]
    with ThreadPoolExecutor(8) as pool:
        results = list(pool.map(lambda c: leg(*c), cases))
    (HERE / "reference.json").write_text(json.dumps(results, indent=1) + "\n")
    print(len(results), "runs")
