"""ngspice reference for the level 16 game: `python3 sim/magnetics-basics/run.py`.

The whole circuit on the screen: battery, two MOSFETs, the coil on its saturating core, capacitor and motor.
`sim/magnetics/run.py` checks the same coil over a wider range, but with an ideal switch and nothing around it.
"""
import json
import math
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / "how-smps-works"))
from run import netlist as buck  # noqa: E402

trapezoid = getattr(np, "trapezoid", None) or np.trapz  # renamed in numpy 2

MU0, MUR, KNEE, BEND = 4e-7 * math.pi, 2200, 0.013, 0.419  # the bend is where it lies at 100 °C
AREA, PATH = 20e-6, 40e-3
T = 10e-6
C = 47e-6
# Names the drawing uses for the parts. The gate drive and the sums that make up the core are not drawn.
PARTS = dict(Vin="battery", M1="upper", M2="lower", Bcoil="coil", C1="capacitor", Rmotor="load")


def connections(deck):
    """Part, first end, second end. A transistor's ends are drain and source."""
    lines = [line.split() for line in deck.splitlines()]
    return [(PARTS[w[0]], w[1], w[3] if w[0][0] == "M" else w[2]) for w in lines if w and w[0] in PARTS]


def netlist(turns, gap, amps):
    # With a light load the filter rings for longer.
    cycles = 2500 if amps < 1 else 300
    gate = [line for line in buck(dict(vin=12.0, duty=5 / 12, f=1 / T), 1, 0).splitlines() if line[:3] in ("Vg1", "Rg1", "Vg2", "Rg2", ".mo")]
    gap_ohm = gap * AREA / (MU0 * (math.sqrt(AREA) + gap) ** 2)
    return "\n".join([
        "* 12 V to 5 V for the winch motor: in -> M1 -> sw -> coil -> out, M2 from sw to ground",
        "Vin in 0 12",
        "M1 in g1 sw nfet",
        "M2 sw g2 0 nfet",
        *gate,
        "* the current of the coil follows from the flux in its core; one volt on b is one tesla",
        f"Bcoil sw out I=(V(h)*{PATH}+V(b)*{gap_ohm})/{turns}",
        "Bflux 0 b I=V(sw,out)",
        f"Cflux b 0 {turns * AREA} IC=0",
        "Rflux b 0 1e12",
        f"Bx x 0 V=(abs(V(b))-{BEND})/{KNEE}",
        f"Bh h 0 V=sgn(V(b))*(abs(V(b))/{MUR}+{(1 - 1 / MUR) * KNEE}*(V(x)>30 ? V(x) : ln(1+exp(min(V(x),30)))))/{MU0}",
        f"C1 out 0 {C} IC=5",
        f"Rmotor out 0 {5 / amps}",
        ".options method=gear reltol=1e-3",
        f".tran 20n {cycles * T} {(cycles - 4) * T} 10n UIC",
        ".control",
        "run",
        "wrdata out.txt v(b) v(out) v(h)",
        "quit",
        ".endc",
        ".end",
    ])


def run(turns, gap, amps):
    with tempfile.TemporaryDirectory() as d:
        Path(d, "deck.cir").write_text(netlist(turns, gap * 1e-3, amps))
        r = subprocess.run(["ngspice", "-b", "deck.cir"], cwd=d, capture_output=True, text=True)
        if not Path(d, "out.txt").exists():
            raise RuntimeError(r.stdout[-1500:] + r.stderr[-1500:])
        m = np.loadtxt(Path(d, "out.txt"))
    t, b, out, h = m[:, 0], m[:, 1], m[:, 3], m[:, 5]
    gap_m = gap * 1e-3
    coil = (h * PATH + b * gap_m * AREA / (MU0 * (math.sqrt(AREA) + gap_m) ** 2)) / turns
    mean = lambda y: float(trapezoid(y, t) / (t[-1] - t[0]))
    return dict(turns=turns, gap=gap, amps=amps, volts=round(mean(out), 4), mean=round(mean(coil), 5), low=round(float(coil.min()), 5),
                peak=round(float(coil.max()), 5), flux=round(float(b.max()), 5), motor_ripple=round(float(out.max() - out.min()) / 5, 5))


if __name__ == "__main__":
    jobs = [(n, 0, 0.3) for n in (5, 6, 8, 9, 12, 16, 24, 32)]
    jobs += [(12, g, 4) for g in (0.2, 0.3, 0.4, 0.6, 1)]
    jobs += [(18, g, 5) for g in (0.4, 0.55, 0.7, 1)]
    jobs += [(8, g, 3.2) for g in (0.1, 0.15, 0.3, 0.4)]
    with ThreadPoolExecutor(os.cpu_count()) as ex:
        res = list(ex.map(lambda j: run(*j), jobs))
    Path(HERE, "reference.json").write_text(json.dumps(dict(netlist=connections(netlist(12, 0, 4)), points=res)) + "\n")
    for r in res:
        print(r)
