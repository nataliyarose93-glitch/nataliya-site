"""ngspice reference for the inductor lesson game: `python3 sim/inductor/run.py`.

Supply, switch, coil, a lamp in series (4 ohm, with the wire of the coil), and one diode in any of six positions. The switch has
no breakdown, so the spike without a path is what the stray capacitance allows. Values are generic.
"""
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
# Node names: plus = supply plus, a = between switch and coil, m = between coil and lamp, 0 = supply minus.
# What the drawing in the game has to match. The end towards supply plus comes first.
NETLIST = [("battery", "plus", "0"), ("switch", "plus", "a"), ("coil", "a", "m"), ("lamp", "m", "0")]
NODES = {part: ends for part, *ends in NETLIST}
# Anode first. "up" lets current through towards supply plus.
DIODES = {
    "none": None,
    "coil up": ("0", "a"),
    "coil down": ("a", "0"),
    "supply up": ("0", "plus"),
    "supply down": ("plus", "0"),
    "switch up": ("a", "plus"),
    "switch down": ("plus", "a"),
}


def run(diode, l, gate, tstop):
    pins = {part: " ".join(ends) for part, ends in NODES.items()}
    deck = f"""* supply -> switch -> coil -> back
Vs s {NODES['battery'][1]} 12
Rsup s {NODES['battery'][0]} 10m
S1 {pins['switch']} g 0 smod
La {pins['coil']} {l} IC=0
Rl {pins['lamp']} 4
Ca a 0 100p IC=0
{f'D1 {diode[0]} {diode[1]} dmod' if diode else ''}
Vg g 0 {gate}
.model smod SW(Ron=5m Roff=100meg Vt=0.5 Vh=0.01)
.model dmod D(Is=1e-9 N=0.9 Rs=5m)
.options reltol=1e-4 method=gear
.tran 20n {tstop} 0 20n UIC
.control
run
linearize v(a) i(La) i(Vs) v(plus)
wrdata out.txt v(a) i(La) i(Vs) v(plus)
quit
.endc
.end
"""
    with tempfile.TemporaryDirectory() as d:
        Path(d, "deck.cir").write_text(deck)
        subprocess.run(["ngspice", "-b", "deck.cir"], cwd=d, capture_output=True, check=False)
        m = np.loadtxt(Path(d, "out.txt"))
    return m[:, 0], m[:, 1], m[:, 3], -m[:, 5], m[:, 7]


def place(name):
    off = 200e-6
    t, va, il, isup, plus = run(DIODES[name], 220e-6, f"PWL(0 1 {off} 1 {off + 1e-7} 0)", 300e-6)
    # Skip the instant of closing, when the stray capacitance takes a short gulp.
    before, after = (t > off / 2) & (t < off), t > off + 2e-7
    return dict(
        name=name,
        diode=DIODES[name],
        switch_volts=float(np.interp(210e-6, t, plus - va)),
        supply_amps=float(isup[before].max()),
        lowest_volts=float(va[after].min()),
        amps_left=float(np.interp(290e-6, t, il)),
    )


def chop(l, duty):
    """The coil driven the way a player taps: 20 kHz from a standing start."""
    T = 50e-6
    t, _, il, _, _ = run(DIODES["coil up"], l, f"PULSE(0 1 0 50n 50n {duty * T - 5e-8} {T})", 600e-6)
    at = np.arange(0, 600.1e-6, 12.5e-6)
    return dict(l=l, duty=duty, t=at.tolist(), i=np.interp(at, t, il).round(4).tolist())


def beat(l, half):
    """The machine that works the switch in rounds 2 and 3: as long closed as open, from no current."""
    t, _, il, _, _ = run(DIODES["coil up"], l, f"PULSE(0 1 0 50n 50n {half - 5e-8} {2 * half})", 12 * half)
    at = np.arange(0, 12.01, 0.5) * half
    return dict(l=l, half=half, t=at.tolist(), i=np.interp(at, t, il).round(4).tolist())


if __name__ == "__main__":
    out = dict(
        netlist=NETLIST,
        places=[place(n) for n in DIODES],
        chops=[chop(l * 1e-6, d) for l in (100, 220, 470, 1000) for d in (0.3, 0.5, 0.8)],
        beats=[beat(l * 1e-6, h * 1e-6) for l, h in ((200, 50), (400, 50), (520, 50), (680, 50), (1500, 50), (520, 100), (1040, 100), (830, 80), (520, 25), (260, 25), (310, 30))],
    )
    Path(HERE, "reference.json").write_text(json.dumps(out) + "\n")
    for p in out["places"]:
        print(p)
