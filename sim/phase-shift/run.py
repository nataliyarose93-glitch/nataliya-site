"""ngspice reference for the phase-shifted full bridge game.

    python3 sim/phase-shift/run.py        # needs ngspice and numpy

Two legs with ideal switches, body diodes and linear output capacitance, a series inductance, a
magnetising inductance, a full-wave rectifier with a 1 V drop, a filter and a resistor. Each switch is
driven through its own dead time; nothing about the swing is assumed. All parts are generic.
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
N, LS, LM, LO, CN = 5.0, 10e-6, 500e-6, 12e-6, 1.6e-9
R_FULL = 48.0**2 / 3000


def run(shift, load, vbus, dead, volts=48.0):
    """`g` is the lagging leg, which starts a push; `l` is the leading leg, which ends it."""
    t = 1 / F
    on = t / 2 - dead - 2e-9
    late = shift * t / 2
    gate = lambda name, node, delay: f"V{name} {node} 0 PULSE(0 10 {delay % t} 1n 1n {on} {t})"
    cycles = 260
    stop, save = (cycles + 1) * t, cycles * t
    deck = f"""* phase-shifted full bridge
Vbus bus 0 {vbus}
SGH bus g ggh 0 smod
SGL g 0 ggl 0 smod
DGH g bus dbody
DGL 0 g dbody
CG g 0 {CN} IC=0
SLH bus l glh 0 smod
SLL l 0 gll 0 smod
DLH l bus dbody
DLL 0 l dbody
CL l 0 {CN} IC=0
{gate('ggh', 'ggh', dead)}
{gate('ggl', 'ggl', t / 2 + dead)}
{gate('glh', 'glh', late + dead)}
{gate('gll', 'gll', late + t / 2 + dead)}
Vi g g1 0
Ls g1 p {LS} IC=0
Lm p l {LM} IC=0
Ep p2 l so sr {N}
Vp p p2 0
Fs sr so Vp {N}
D1 so k drect
D2 sr k drect
D3 0 so drect
D4 0 sr drect
Vd k x 1
Lo x out {LO} IC={volts / R_FULL * load}
Co out 0 200u IC={volts}
Ro out 0 {R_FULL / load}
Rg so 0 100k
.model smod SW(Ron=5m Roff=10meg Vt=5 Vh=1)
.model dbody D(Is=1e-9 N=0.2 Rs=5m)
.model drect D(Is=1e-6 N=0.05 Rs=0.2m Cjo=50p)
.options method=gear reltol=1e-3 abstol=1e-5 vntol=1e-3 itl4=300 gmin=1e-9 cshunt=1e-13
.tran 4n {stop} {save - t} 4n UIC
.control
run
linearize v(g) v(l) i(Vi) v(out)
wrdata out.txt v(g) v(l) i(Vi) v(out)
quit
.endc
.end
"""
    with tempfile.TemporaryDirectory() as d:
        Path(d, "deck.cir").write_text(deck)
        r = subprocess.run(["ngspice", "-b", "deck.cir"], cwd=d, capture_output=True, text=True)
        f = Path(d, "out.txt")
        if not f.exists():
            raise RuntimeError(r.stdout[-1500:] + r.stderr[-1500:])
        m = np.loadtxt(f)
    tt = (m[:, 0] - (save - t))
    return tt, dict(g=m[:, 1], l=m[:, 3], i=m[:, 5], out=m[:, 7])


def measure(shift, load, vbus, dead):
    tt, c = run(shift, load, vbus, dead)
    t = 1 / F
    at = lambda k, when: float(np.interp(when, tt, c[k]))
    # Second period of the record: its low sides turn off at the start of the high sides' dead time.
    g_off = t
    l_off = t * (1 + shift / 2)
    # Voltage across the switch about to close is what is missing to the bus.
    left = lambda k, off: vbus - at(k, off + dead - 1e-9)
    ns = np.arange(0, dead * 1e9 - 3, 10)
    return dict(
        shift=shift, load=load, vbus=vbus, dead=dead,
        volts=float(c["out"].mean()),
        amps_lead=abs(at("i", l_off)), amps_lag=abs(at("i", g_off)),
        lead_left=left("l", l_off), lag_left=left("g", g_off),
        lag_wave=[round(vbus - at("g", g_off + x * 1e-9), 1) for x in ns],
    )


OUTPUT = [(s, l, v, 150e-9) for s in (0.3, 0.5, 0.7, 0.85) for l in (0.3, 0.6, 1.0) for v in (340.0, 400.0)]
SWINGS = [(s, l, 400.0, d * 1e-9) for s, l in ((0.63, 0.2), (0.65, 0.3), (0.67, 0.4), (0.69, 0.5), (0.75, 1.0)) for d in (40, 80, 120, 150, 180, 210, 260, 340)]

if __name__ == "__main__":
    with ThreadPoolExecutor(os.cpu_count()) as ex:
        points = list(ex.map(lambda p: measure(*p), OUTPUT + SWINGS))
    HERE.joinpath("reference.json").write_text(json.dumps(points) + "\n")
    print(len(points))
