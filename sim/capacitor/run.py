"""ngspice reference for the capacitor lesson game: `python3 sim/capacitor/run.py`.

A constant-current load on a capacitor. The rail charges it through a switch, a resistor and an
almost ideal diode. All values are generic.
"""
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent


def run(volts, ohms, amps, c, gate, v0, tstop, step):
    deck = f"""* rail -> switch -> resistor -> diode -> capacitor, load across the capacitor
Vrail rail 0 {volts}
S1 rail a g 0 smod
Rs a b {ohms}
D1 b cap dmod
C1 cap 0 {c} IC={v0}
Iload cap 0 {amps}
Vg g 0 {gate}
.model smod SW(Ron=1m Roff=1g Vt=0.5 Vh=0.01)
.model dmod D(Is=1e-9 N=0.02 Rs=1m)
.options reltol=1e-5
.tran {step} {tstop} 0 {step} UIC
.control
run
linearize v(cap)
wrdata out.txt v(cap)
quit
.endc
.end
"""
    with tempfile.TemporaryDirectory() as d:
        Path(d, "deck.cir").write_text(deck)
        subprocess.run(["ngspice", "-b", "deck.cir"], cwd=d, capture_output=True, check=False)
        return np.loadtxt(Path(d, "out.txt")).T


def gap(c, start, stop):
    t, v = run(5, 1, 0.05, c, f"PWL(0 1 {start} 1 {start + 1e-7} 0 {stop} 0 {stop + 1e-7} 1)", 4.95, 0.24, 2e-5)
    at = np.arange(0, 0.2401, 0.01)
    return dict(c=c, start=start, stop=stop, t=at.round(3).tolist(), v=np.interp(at, t, v).round(4).tolist(), low=float(v.min()))


def stripes(c, duty, amps):
    T = 0.02
    t, v = run(9, 36, amps, c, f"PULSE(0 1 0 1u 1u {duty * T - 1e-6} {T})", 4.5, 1.6, 2e-5)
    last = t > 1.6 - T
    return dict(c=c, duty=duty, amps=amps, low=float(v[last].min()), high=float(v[last].max()))


if __name__ == "__main__":
    out = dict(
        gaps=[gap(c * 1e-6, 0.06, 0.06 + g) for c in (470, 1000, 2200, 4700) for g in (0.03, 0.06, 0.12)],
        stripes=[stripes(c * 1e-6, d, a) for c in (470, 1500, 3300) for d, a in ((0.4, 0.05), (0.6, 0.05), (0.8, 0.1))],
    )
    Path(HERE, "reference.json").write_text(json.dumps(out) + "\n")
    print(out["stripes"], [g["low"] for g in out["gaps"]])
