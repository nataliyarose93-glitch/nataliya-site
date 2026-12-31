"""ngspice reference for the flyback lesson game: `python3 sim/flyback/run.py`.

Netlist, checked pin by pin (a dot marks the pin named first in each winding):
  Vb  bus 0          400 V bus
  Lp  bus x          primary, dot at bus; Lk is its leakage: x to sw
  S1  sw 0           the switch
  Ls  0 a            secondary, dot at output minus, so it conducts only while S1 is open
  D1  a out          output diode, anode at the winding
  Co  out 0          output capacitor, with the load across it
  D2  sw c           clamp diode, anode at the switch; Cc and Rc from c back to bus
Primary and secondary share node 0 only because ngspice needs a reference. The real thing is isolated.
All values are generic. `NETLIST` below is the same list for the drawing, without the clamp.
"""
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
LP, NP, FSW = 6e-3, 60, 65e3

# What the drawing has to show: part, then the nodes at its two pins. The first pin of a winding has the dot,
# the first pin of the diode is its anode. `sim/flyback/board.test.ts` compares the drawing with this.
NETLIST = [
    ["bus", "bus", "0"], ["primary", "bus", "sw"], ["switch", "sw", "0"], ["secondary", "r", "a"],
    ["diode", "a", "out"], ["capacitor", "out", "r"], ["load", "out", "r"],
]


def check_netlist(deck):
    """NETLIST is what the deck says, with two things put back: the leakage inductance is part of the primary, and
    the output side has its own return `r`, which the deck ties to node 0 because ngspice needs a reference."""
    names = dict(bus="Vb", primary="Lp", switch="S1", secondary="Ls", diode="D1", capacitor="Co", load="Rl")
    lines = {l.split()[0]: l.split()[1:3] for l in deck.splitlines() if len(l.split()) > 2}
    assert lines["Vm"] == ["bus", "p"] and lines["Lk"] == ["x", "sw"]
    for part, *nets in NETLIST:
        right = part in ("secondary", "diode", "capacitor", "load")
        found = [{"p": "bus", "x": "sw", "0": "r" if right else "0"}.get(n, n) for n in lines[names[part]]]
        assert found == nets, (part, found)


def run(turns, bus, gate, load, cap, start, tstop, tstep, leak, tstart=0.0):
    ls = LP * (turns / NP) ** 2
    clamp = "" if leak == 0 else """D2 sw c dclamp
Cc c bus 10n
Rc c bus 15k"""
    deck = f"""* flyback
Vb bus 0 {bus}
Vm bus p 0
Lp p x {LP} IC=0
Lk x sw {max(leak, 1e-4) * LP} IC=0
Ls 0 a {ls} IC=0
K1 Lp Ls 1
S1 sw 0 g 0 smod
Csw sw 0 5p
D1 a out dout
Co out 0 {cap} IC={start}
{load}
{clamp}
Vg g 0 {gate}
.model smod SW(Ron=0.5 Roff=100meg Vt=0.5 Vh=0.05)
.model dout D(Is=1e-7 N=1.5 Rs=10m)
.model dclamp D(Is=1e-9 N=1 Rs=0.5)
.options reltol=1e-3 method=gear
.tran {tstep} {tstop} {tstart} {tstep} UIC
.control
run
linearize v(out) i(Lp) i(Ls) v(sw)
wrdata out.txt v(out) i(Lp) i(Ls) v(sw)
quit
.endc
.end
"""
    if load.startswith("Rl"):
        check_netlist(deck)
    with tempfile.TemporaryDirectory() as d:
        Path(d, "deck.cir").write_text(deck)
        r = subprocess.run(["ngspice", "-b", "deck.cir"], cwd=d, capture_output=True, text=True, check=False)
        if not Path(d, "out.txt").exists():
            raise SystemExit(r.stdout[-2000:] + r.stderr[-2000:])
        m = np.loadtxt(Path(d, "out.txt"))
    return m[:, 0], m[:, 1], m[:, 3], m[:, 5], m[:, 7]


def by_hand(name, turns, presses, amps, tstop):
    """The switch the way a player presses it: [on, off] times in seconds."""
    points = ["0 0"]
    for on, off in presses:
        points += [f"{on} 0", f"{on + 2e-8} 1", f"{off} 1", f"{off + 2e-8} 0"]
    # The load draws nothing from an empty capacitor.
    load = f"B1 out 0 I={amps}*(1-exp(-max(V(out),0)/0.05))"
    t, vo, ip, isec, _ = run(turns, 400, f"PWL({' '.join(points)})", load, 10e-6, 0, tstop, 1e-8, 0)
    at = np.arange(0, tstop, tstop / 40)
    core = ip + np.abs(isec) * turns / NP
    return dict(name=name, turns=turns, presses=presses, load=amps, t=at.tolist(),
                v=np.interp(at, t, vo).round(3).tolist(), i=np.interp(at, t, core).round(4).tolist())


def settled(turns, duty, ohms, bus=400):
    T = 1 / FSW
    tau_start = max(1.0, bus * duty / (1 - duty) * turns / NP)
    t, vo, ip, isec, sw = run(turns, bus, f"PULSE(0 1 0 20n 20n {duty * T} {T})", f"Rl out 0 {ohms}",
                              22e-6 * 10 / ohms + 10e-6, tau_start, 9e-3, 4e-8, 0.015, 8.5e-3)
    core = ip + np.abs(isec) * turns / NP
    x = (t % T) - duty * T
    # Across the switch while the core stores, while it gives, once the spike is over, and while it is empty.
    empty = (x > 0) & (core < 0.004)
    parts = [(x < -0.3e-6) & (x > 0.3e-6 - duty * T), (x > 2.5e-6) & (core > 0.02), empty]
    across = [float(np.median(sw[m])) if m.sum() > 50 else None for m in parts]
    return dict(turns=turns, duty=duty, ohms=ohms, bus=bus, volts=float(vo.mean()), peak=float(ip.max()),
                valley=float(core.min()), stress=float(sw.max()), across=across, empty=float(empty.mean()),
                ripple=float(vo.max() - vo.min()))


if __name__ == "__main__":
    us = 1e-6
    out = dict(
        hand=[
            by_hand("one push into an empty capacitor", 4, [[1 * us, 8 * us]], 0, 40 * us),
            by_hand("a push too short", 4, [[1 * us, 4 * us]], 0, 40 * us),
            by_hand("keeping a chip alive", 4, [[1 * us, 9 * us], [40 * us, 46 * us], [70 * us, 77 * us]], 1.2, 100 * us),
            by_hand("pressing again before the core is empty", 4, [[1 * us, 9 * us], [16 * us, 20 * us]], 2.0, 50 * us),
        ],
        steady=[settled(n, d, r, b) for n, d, r, b in [
            # Round 2: one duty, more and more turns, three customers.
            (4, 0.217, 4.8, 400), (6, 0.217, 4.8, 400), (7, 0.217, 4.8, 400), (8, 0.217, 4.8, 400),
            (2, 0.217, 0.83, 400), (3, 0.217, 0.83, 400), (4, 0.217, 0.83, 400),
            (3, 0.217, 19.2, 400), (10, 0.217, 19.2, 400), (13, 0.217, 19.2, 400), (15, 0.217, 19.2, 400),
            # Round 3: always about 12 V.
            (3, 0.39, 6, 400), (4, 0.325, 6, 400), (7, 0.214, 6, 400), (12, 0.137, 6, 400),
            (4, 0.32, 4, 420), (5, 0.27, 4, 420), (7, 0.206, 4, 420), (5, 0.325, 4, 320), (7, 0.255, 4, 320), (8, 0.23, 4, 320), (11, 0.18, 4, 320),
        ]],
        # What the rounds show: turns, on-time in us, rated volts, watts, bus.
        screen=[dict(on=on * us, rated=v, watts=w, **settled(n, on * us * FSW, v * v / w, b)) for n, on, v, w, b in [
            (4, 3.3, 12, 24, 400), (5, 3.3, 12, 24, 400), (6, 3.3, 12, 24, 400), (7, 3.3, 12, 24, 400), (8, 3.3, 12, 24, 400), (9, 3.3, 12, 24, 400),
            (7, 2.4, 15, 24, 400), (7, 3.3, 15, 24, 400), (7, 3.8, 15, 24, 400), (7, 4.5, 15, 24, 400), (7, 5.2, 15, 24, 400),
            (7, 3.3, 24, 24, 430), (12, 3.4, 24, 24, 430), (16, 2.7, 24, 24, 430), (13, 3.7, 28, 24, 420), (9, 4.6, 28, 24, 420),
            (3, 4, 5, 15, 320), (5, 2.7, 5, 15, 320), (2, 5.4, 5, 12, 310), (7, 2.1, 5, 12, 310),
        ]],
        netlist=NETLIST,
    )
    Path(HERE, "reference.json").write_text(json.dumps(out) + "\n")
    for s in out["steady"] + out["screen"]:
        print({k: round(v, 3) if isinstance(v, float) else v for k, v in s.items()})
