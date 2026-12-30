"""ngspice reference for the inductor lesson game: `python3 sim/inductor/run.py`.

Supply, switch, coil with its resistance, and one diode in any of six positions. The switch has
no breakdown, so the spike without a path is what the stray capacitance allows. Values are generic.
"""
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
# Node names: plus = supply plus, a = between switch and coil, 0 = supply minus.
DIODES = {
    "none": None,
    "coil up": "D1 0 a dmod",
    "coil down": "D1 a 0 dmod",
    "supply up": "D1 0 plus dmod",
    "supply down": "D1 plus 0 dmod",
    "switch up": "D1 a plus dmod",
    "switch down": "D1 plus a dmod",
}


def run(diode, l, gate, tstop):
    deck = f"""* supply -> switch -> coil -> back
Vs s 0 12
Rsup s plus 10m
S1 plus a g 0 smod
La a m {l} IC=0
Rl m 0 4
Ca a 0 100p IC=0
{diode or ''}
Vg g 0 {gate}
.model smod SW(Ron=5m Roff=100meg Vt=0.5 Vh=0.01)
.model dmod D(Is=1e-9 N=0.9 Rs=5m)
.options reltol=1e-4 method=gear
.tran 20n {tstop} 0 20n UIC
.control
run
linearize v(a) i(La) i(Vs)
wrdata out.txt v(a) i(La) i(Vs)
quit
.endc
.end
"""
    with tempfile.TemporaryDirectory() as d:
        Path(d, "deck.cir").write_text(deck)
        subprocess.run(["ngspice", "-b", "deck.cir"], cwd=d, capture_output=True, check=False)
        m = np.loadtxt(Path(d, "out.txt"))
    return m[:, 0], m[:, 1], m[:, 3], -m[:, 5]


def place(name):
    off = 200e-6
    t, va, il, isup = run(DIODES[name], 220e-6, f"PWL(0 1 {off} 1 {off + 1e-7} 0)", 300e-6)
    # Skip the instant of closing, when the stray capacitance takes a short gulp.
    before, after = (t > off / 2) & (t < off), t > off + 2e-7
    return dict(
        name=name,
        supply_amps=float(isup[before].max()),
        lowest_volts=float(va[after].min()),
        amps_left=float(np.interp(290e-6, t, il)),
    )


def chop(l, duty):
    """The coil driven the way a player taps: 20 kHz from a standing start."""
    T = 50e-6
    t, _, il, _ = run(DIODES["coil up"], l, f"PULSE(0 1 0 50n 50n {duty * T - 5e-8} {T})", 600e-6)
    at = np.arange(0, 600.1e-6, 12.5e-6)
    return dict(l=l, duty=duty, t=at.tolist(), i=np.interp(at, t, il).round(4).tolist())


if __name__ == "__main__":
    out = dict(
        places=[place(n) for n in DIODES],
        chops=[chop(l * 1e-6, d) for l in (100, 220, 470, 1000) for d in (0.3, 0.5, 0.8)],
    )
    Path(HERE, "reference.json").write_text(json.dumps(out) + "\n")
    for p in out["places"]:
        print(p)
