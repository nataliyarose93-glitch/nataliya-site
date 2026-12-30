"""ngspice reference for the level 6 game: `python3 sim/pfc/run.py`.

A bridge rectifier and a boost converter on 50 Hz mains, twice:
- shapes: a small coil at 50 kHz, one duty per eighth of the half cycle, into a stiff 400 V bus;
- shows: a large coil with a current loop at 3 kW, a 2 mF bus and a load that changes every half cycle.
Values are generic and nearly lossless. This is a simulation only.
"""
import json
import os
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
HALF = 10e-3
BUS = 400.0

MODELS = """.model smod SW(Ron=5m Roff=10meg Vt=0.5 Vh=0.01)
.model dmod D(Is=1e-6 N=0.5 Rs=2m)
"""
BRIDGE = """D1 l p dmod
D2 n p dmod
D3 0 l dmod
D4 0 n dmod
"""


def spice(deck, columns):
    with tempfile.TemporaryDirectory() as d:
        Path(d, "deck.cir").write_text(deck)
        r = subprocess.run(["ngspice", "-b", "deck.cir"], cwd=d, capture_output=True, text=True)
        if not Path(d, "out.txt").exists():
            raise RuntimeError(r.stdout[-2000:] + r.stderr[-2000:])
        m = np.loadtxt(Path(d, "out.txt"))
    return m[:, 0], [m[:, 2 * k + 1] for k in range(columns)]


def integral(t, y):
    return float(np.sum((y[1:] + y[:-1]) / 2 * np.diff(t)))


def steps(values, every, edge=1e-7):
    out = [f"0 {values[0]}"]
    for k, v in enumerate(values[1:], 1):
        out += [f"{k * every - edge} {values[k - 1]}", f"{k * every} {v}"]
    return "PWL(" + " ".join(out) + ")"


def shape(duties):
    f, t_sw = 50e3, 20e-6
    t, (vin, iin) = spice(f"""* boost with an empty coil after every cycle
Vac l n SIN(0 {220 * 2 ** 0.5} 50)
{BRIDGE}L1 p x 12.5u IC=0
S1 x 0 g 0 smod
D5 x bus dmod
Vbus bus 0 {BUS}
Vsaw saw 0 PULSE(0 1 0 {t_sw - 2e-9} 1n 1n {t_sw})
Vd d 0 {steps(duties, HALF / 8)}
Bg g 0 V = V(saw) < V(d) ? 1 : 0
{MODELS}.options reltol=1e-3 method=gear
.tran 25n {HALF} 0 25n UIC
.control
run
wrdata out.txt v(l,n) i(Vac)
quit
.endc
.end
""", 2)
    iin = -iin
    # Average over each switching cycle: what an input filter would leave.
    total = np.concatenate([[0], np.cumsum((iin[1:] + iin[:-1]) / 2 * np.diff(t))])
    average = lambda edges: np.diff(np.interp(edges, t, total)) / np.diff(edges)
    smooth = average(np.linspace(0, HALF, round(HALF / t_sw) + 1))
    watts = integral(t, vin * iin) / HALF
    amps = float(np.sqrt(np.mean(smooth ** 2)))
    return dict(duties=duties, watts=watts, amps=amps, powerFactor=watts / 220 / amps,
                slices=[round(float(s), 3) for s in average(np.linspace(0, HALF, 9))], peak=float(smooth.max()))


def show(job):
    """`amps`, `mains` and `watts` hold one value per half cycle."""
    amps, mains, watts = job
    n = len(amps)
    t, (bus, iin, vin) = spice(f"""* boost with a current loop, constant-power load
Vw w 0 SIN(0 1 50)
Vm mains 0 {steps(mains, HALF)}
Vr ref 0 {steps(amps, HALF)}
Vp load 0 {steps(watts, HALF)}
Bac l n V = V(w) * V(mains) * 1.41421356
{BRIDGE}Vsense p s 0
L1 s x 500u IC=0
S1 x 0 err 0 loop
D5 x bus dmod
Cbus bus 0 2m IC={BUS}
Bload bus 0 I = V(load) / max(V(bus), 100)
* On while the coil current is more than 1.5 A below the wanted sine, off when 1.5 A above.
Berr err 0 V = V(ref) * 1.41421356 * abs(V(w)) - i(Vsense)
Rerr err 0 1k
.model loop SW(Ron=5m Roff=10meg Vt=0 Vh=1.5)
{MODELS}.options reltol=1e-3
.tran 50n {n * HALF} 0 50n UIC
.control
run
wrdata out.txt v(bus) i(Vsense) v(s)
quit
.endc
.end
""", 3)
    ends = [float(np.interp(k * HALF, t, bus)) for k in range(1, n + 1)]
    late = t > (n - 1) * HALF
    p = integral(t[late], (vin * iin)[late]) / HALF
    a = (integral(t[late], iin[late] ** 2) / HALF) ** 0.5
    return dict(amps=amps, mains=mains, watts=watts, ends=ends,
                lowest=float(bus.min()), highest=float(bus.max()), powerFactor=p / mains[-1] / a)


if __name__ == "__main__":
    sym = lambda *half: [*half, *half[::-1]]
    shapes = [sym(0, 0, 0, 0.1), sym(0, 0, 0, 0.18), sym(0.15, 0.15, 0.15, 0.15), sym(0.26, 0.21, 0.165, 0.14),
              sym(0.3, 0.3, 0.2, 0.05), sym(0.1, 0.24, 0.18, 0.15), sym(0.15, 0.15, 0.15, 0.26)]
    shows = [
        ([5, 5, 10, 10, 10, 5], [220] * 6, [1100, 2200, 2200, 2200, 1100, 1100]),
        ([13.5, 13.5, 13.5, 4, 4, 9], [220] * 6, [3000, 3000, 600, 600, 1800, 1800]),
        ([9, 9, 11, 13, 13, 13], [220, 200, 180, 180, 180, 180], [2000, 2000, 2400, 2400, 2400, 2000]),
    ]
    with ThreadPoolExecutor(os.cpu_count()) as ex:
        a, b = ex.map(shape, shapes), ex.map(show, shows)
        out = dict(shapes=list(a), shows=list(b))
    Path(HERE, "reference.json").write_text(json.dumps(out) + "\n")
    for s in out["shapes"]:
        print(s["duties"][:4], *(f"{k}={s[k]:.3f}" for k in ("watts", "amps", "powerFactor", "peak")), s["slices"][:4])
    for s in out["shows"]:
        print([round(v, 1) for v in s["ends"]], *(f"{k}={s[k]:.2f}" for k in ("lowest", "highest", "powerFactor")))
