"""ngspice reference for the power device lesson game: `python3 sim/power-devices/run.py`.

One leg of a soft-switched full bridge at the moment it changes over, checked pin by pin:
  Vb bus 0          bus
  M1 bus g1 a       upper switch, on at first
  M2 a g2 0         lower switch
  Il a 0            the magnetising current leaves the middle, so it pulls the middle down once M1 is off
  F1 bus a, F2 a 0  output charge of each switch, as a curve of its voltage
  V1 u1 a, V2       drivers, each referred to the source of its own switch
M1 opens, the current moves the middle towards 0, and M2 closes after the dead time. If the chips
hold more charge than the current can move in that time, M2 closes on what is left of the voltage.

Four devices, each at several chip sizes. All values are generic, typical of public data sheets.
"""
import json
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
# ohm: cold resistance the values belong to; everything else scales with the size of the chip.
# charge q1 * tanh(v / v1) + c * v
DEVICES = {
    "si": dict(ohm=65e-3, hot=2.1, on=12, off=0, wake=3.5, kp=40, cgs=3e-9, cgd=(0.6e-9, 6e-12), q1=370e-9, v1=15, c=75e-12, diode="Is=1e-9 N=1.3 Rb=10m", rg=6),
    "sic": dict(ohm=60e-3, hot=1.25, on=15, off=-3, wake=3.0, kp=12, cgs=1.3e-9, cgd=(0.2e-9, 5e-12), q1=40e-9, v1=40, c=95e-12, diode="Is=1e-9 N=5 Rb=60m", rg=8),
    "gan": dict(ohm=50e-3, hot=2.0, on=6, off=0, wake=1.4, kp=30, cgs=0.25e-9, cgd=(0.05e-9, 2e-12), q1=20e-9, v1=50, c=90e-12, diode="Is=1e-30 N=1", rg=8),
    "sic1200": dict(ohm=75e-3, hot=1.6, on=15, off=-3, wake=3.0, kp=12, cgs=1.5e-9, cgd=(0.2e-9, 5e-12), q1=45e-9, v1=60, c=65e-12, diode="Is=1e-9 N=5 Rb=60m", rg=8),
}


def handover(name, ohm, bus, amps, dead):
    d = DEVICES[name]
    n = d["ohm"] / ohm
    hot = ohm * d["hot"]
    t0 = 50e-9
    e = 5e-9
    end = t0 + dead + 150e-9
    # A voltage that follows the charge in nC sits on 1 nF. The current it needs is the current of the capacitance.
    charge = lambda k, p, m: f"""Bq{k} q{k} 0 V={d['q1'] * n * 1e9}*tanh(v({p},{m})/{d['v1']}) + {d['c'] * n * 1e9}*v({p},{m})
Vq{k} q{k} r{k} 0
Cq{k} r{k} 0 1n
F{k} {p} {m} Vq{k} 1"""
    deck = f"""* handover of a soft-switched leg
Vb bus 0 {bus}
M1 bus g1 a mos
M2 a g2 0 mos
{charge(1, 'bus', 'a')}
{charge(2, 'a', '0')}
Il a 0 {amps}
R1 u1 g1 {d['rg']}
R2 u2 g2 {d['rg']}
V1 u1 a PWL(0 {d['on']} {t0} {d['on']} {t0 + e} {d['off']})
V2 u2 0 PWL(0 {d['off']} {t0 + dead} {d['off']} {t0 + dead + e} {d['on']})
.model mos VDMOS(Vto={d['wake']} Kp={d['kp'] * n} Rd={hot * 0.9} Rs={hot * 0.02} Rg=0.01 Cgs={d['cgs'] * n} Cgdmax={d['cgd'][0] * n} Cgdmin={d['cgd'][1] * n} A=0.5 Cjo=1p M=0.5 Vj=0.8 {d['diode']})
.ic v(a)={bus - amps * hot} v(g1)={bus - amps * hot + d['on']}
.options reltol=1e-3 abstol=1e-9 method=gear
.tran 0.1n {end} 0 0.1n
.control
run
linearize v(a) i(Vb) i(V1) i(V2) v(u1) v(u2)
let w1 = -i(V1)*(v(u1)-v(a))
let w2 = -i(V2)*v(u2)
let q2 = -i(V2)
wrdata out.txt v(a) i(Vb) w1 w2 q2
quit
.endc
.end
"""
    with tempfile.TemporaryDirectory() as tmp:
        Path(tmp, "deck.cir").write_text(deck)
        r = subprocess.run(["ngspice", "-b", "deck.cir"], cwd=tmp, capture_output=True, text=True, check=False)
        if not Path(tmp, "out.txt").exists():
            raise SystemExit(r.stdout[-2000:] + r.stderr[-2000:])
        m = np.loadtxt(Path(tmp, "out.txt"))
    t, a, ib, w1, w2, iq = [m[:, 0]] + [m[:, k] for k in (1, 3, 5, 7, 9)]
    # The bus gives charge, the load takes a share of it. The stored energy is the same before and
    # after, because the two switches only change places. What is missing is heat.
    # The gates change places too, so what the drivers give is heat as well: the gate loss.
    k = t >= t0
    lost = np.trapezoid((-ib * bus - amps * a + w1 + w2)[k], t[k])
    # The diode shares the current of a small chip, so the closed switch is measured, not calculated.
    conduction = -amps * float(a[-1]) * 150e-9
    closing = t0 + dead + e
    left = float(np.interp(closing, t, a))
    arrived = np.where((t > t0) & (a < 0.02 * bus))[0]
    return dict(device=name, ohm=ohm, bus=bus, amps=amps, dead=dead, joules=float(lost - conduction), gate=float(np.trapezoid(iq, t)), left=left, travel=float(t[arrived[0]] - t0) if len(arrived) else None)


if __name__ == "__main__":
    cases = []
    for name, sizes in dict(si=(30e-3, 45e-3, 65e-3, 100e-3, 160e-3), sic=(20e-3, 35e-3, 60e-3, 100e-3), gan=(20e-3, 35e-3, 50e-3, 100e-3)).items():
        cases += [(name, r, 400, 8, d) for r in sizes for d in (80e-9, 150e-9, 250e-9)]
    cases += [("sic1200", r, 800, 4, d) for r in (30e-3, 50e-3, 75e-3, 120e-3) for d in (80e-9, 150e-9, 250e-9)]
    with ThreadPoolExecutor(8) as pool:
        out = list(pool.map(lambda c: handover(*c), cases))
    (HERE / "reference.json").write_text(json.dumps(out, indent=1) + "\n")
    for o in out:
        print(o["device"], f"{o['ohm'] * 1e3:.0f} mOhm, {o['dead'] * 1e9:.0f} ns: {o['joules'] * 1e6:.1f} uJ, gate {o['gate'] * 1e9:.1f} nC, {o['left']:.0f} V left, moved in", o["travel"] and f"{o['travel'] * 1e9:.0f} ns")
