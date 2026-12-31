"""ngspice reference for the capacitor lesson game: `python3 sim/capacitor/run.py`.

A 6 V supply that fails for a moment, over and over, a charging resistor, and a capacitor in parallel with a
constant-current load. All values are generic.
"""
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
# Node names: plus = supply plus, a = between switch and resistor, out = capacitor and computer, 0 = supply minus.
# What the drawing in the game has to match. The end towards supply plus comes first.
NETLIST = [("supply", "plus", "0"), ("switch", "plus", "a"), ("resistor", "a", "out"), ("capacitor", "out", "0"), ("computer", "out", "0")]
PINS = {part: " ".join(ends) for part, *ends in NETLIST}
ON = 0.1


def run(c, amps, off, cycles=30):
    period = ON + off
    deck = f"""* supply -> switch -> resistor -> capacitor, computer across the capacitor
Vs {PINS['supply']} 6
S1 {PINS['switch']} g 0 smod
Rc {PINS['resistor']} 8
Vc out x 0
C1 x 0 {c} IC=5
Iload {PINS['computer']} {amps}
Vg g 0 PULSE(0 1 0 1u 1u {ON - 1e-6} {period})
.model smod SW(Ron=1m Roff=1g Vt=0.5 Vh=0.01)
.options reltol=1e-5
.tran 50u {cycles * period} {(cycles - 2) * period} 50u UIC
.control
run
linearize v(out) i(Vc)
wrdata out.txt v(out) i(Vc)
quit
.endc
.end
"""
    with tempfile.TemporaryDirectory() as d:
        Path(d, "deck.cir").write_text(deck)
        subprocess.run(["ngspice", "-b", "deck.cir"], cwd=d, capture_output=True, check=False)
        m = np.loadtxt(Path(d, "out.txt"))
    t = m[:, 0] - (cycles - 2) * period
    # Away from the edges, where a sample could fall on either side.
    at = (np.arange(0, 40) + 0.4) * period / 20
    return dict(
        c=c, amps=amps, off=off, t=at.round(6).tolist(),
        v=np.interp(at, t, m[:, 1]).round(4).tolist(), i=np.interp(at, t, m[:, 3]).round(5).tolist(),
        low=float(m[:, 1].min()), high=float(m[:, 1].max()),
    )


if __name__ == "__main__":
    # Only capacitors that never run empty: ngspice would pull the voltage below zero.
    cases = [(1000, 50, 60), (1800, 50, 60), (2400, 50, 60), (10000, 50, 60), (3600, 100, 60), (4700, 100, 60),
             (1800, 50, 120), (3600, 50, 120), (3000, 50, 100), (900, 50, 30), (1200, 50, 40)]
    out = dict(netlist=NETLIST, runs=[run(c * 1e-6, a * 1e-3, off * 1e-3) for c, a, off in cases])
    Path(HERE, "reference.json").write_text(json.dumps(out) + "\n")
    for r in out["runs"]:
        print(r["c"], r["amps"], r["off"], round(r["low"], 3), round(r["high"], 3))
