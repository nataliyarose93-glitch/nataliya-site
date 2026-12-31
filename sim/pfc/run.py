"""ngspice reference for the level 6 game: `python3 sim/pfc/run.py`.

A bridge rectifier and a boost converter on 50 Hz mains, twice:
- shapes: a small coil at 50 kHz, one duty per eighth of the half cycle, into a stiff 400 V bus;
- events: a large coil with a current loop, a 2 mF bus, and a load or a mains voltage that steps once.
Both are the circuit drawn in the game: `NETLIST` goes into `reference.json`, and the tests join up the drawn
wires and compare. Values are generic. This is a simulation only.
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
LOAD = 3000.0

# The parts and the nodes they join. A diode conducts from its first node to its second.
NETLIST = dict(
    mains=("l", "n"), d1=("l", "p"), d2=("n", "p"), d3=("0", "l"), d4=("0", "n"),
    coil=("p", "x"), switch=("x", "0"), valve=("x", "bus"), capacitor=("bus", "0"), load=("bus", "0"),
)


def circuit(**element):
    """Every part between its two nodes, with a 0 V source that measures the current from the first to the second."""
    lines = []
    for part, (a, b) in NETLIST.items():
        lines.append(f"Vi_{part} {a} m_{part} 0")
        body = element[part[0] if part[0] == "d" else part]
        lines.append(body.format(name=part, a=f"m_{part}", b=b))
    return "\n".join(lines)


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


def step(before, after, at):
    return f"PWL(0 {before} {at - 1e-7} {before} {at} {after})"


def shape(duties):
    t_sw = 20e-6
    parts = circuit(
        mains=f"Vac {{a}} {{b}} SIN(0 {220 * 2 ** 0.5} 50)",
        d="D{name} {a} {b} dmod",
        coil="L1 {a} {b} 12.5u IC=0",
        switch="S1 {a} {b} g 0 smod",
        valve="D5 {a} {b} dmod",
        capacitor=f"Vbus {{a}} {{b}} {BUS}",
        load=f"Rload {{a}} {{b}} {BUS ** 2 / LOAD}",
    )
    t, (vin, i_mains, coil, switch, valve) = spice(f"""* boost with an empty coil after every cycle
{parts}
Vsaw saw 0 PULSE(0 1 0 {t_sw - 2e-9} 1n 1n {t_sw})
Vd d 0 {steps(duties, HALF / 8)}
Bg g 0 V = V(saw) < V(d) ? 1 : 0
.model smod SW(Ron=5m Roff=10meg Vt=0.5 Vh=0.01)
.model dmod D(Is=1e-6 N=0.5 Rs=2m)
.options reltol=1e-3 method=gear
.tran 25n {HALF} 0 25n UIC
.control
run
wrdata out.txt v(l,n) i(Vi_mains) i(Vi_coil) i(Vi_switch) i(Vi_valve)
quit
.endc
.end
""", 5)
    i_in = -i_mains
    # Average over each switching cycle: what an input filter would leave.
    total = np.concatenate([[0], np.cumsum((i_in[1:] + i_in[:-1]) / 2 * np.diff(t))])
    average = lambda edges: np.diff(np.interp(edges, t, total)) / np.diff(edges)
    smooth = average(np.linspace(0, HALF, round(HALF / t_sw) + 1))
    watts = integral(t, vin * i_in) / HALF
    amps = float(np.sqrt(np.mean(smooth ** 2)))
    # The three cycles the game zooms into, for the first half: `at` in switching cycles from the first.
    zoom = []
    for k in range(4):
        first = round((k + 0.5) / 8 * HALF / t_sw) - 1
        for at in np.arange(0.075, 3, 0.1):
            now = (first + at) * t_sw
            zoom.append(dict(slice=k, at=round(float(at), 3), **{
                name: round(float(np.interp(now, t, y)), 2)
                for name, y in dict(coil=coil, switch=switch, valve=valve, mains=i_in).items()}))
    return dict(duties=duties, watts=watts, amps=amps, powerFactor=watts / 220 / amps,
                slices=[round(float(s), 3) for s in average(np.linspace(0, HALF, 9))], peak=float(smooth.max()), zoom=zoom)


def event(job):
    """`at` and `follow` in half cycles; `watts`, `mains` and `amps` before and after."""
    watts, mains, amps, at, follow = job
    n = 10
    parts = circuit(
        mains="Bac {a} {b} V = V(w) * V(mains) * 1.41421356",
        d="D{name} {a} {b} dmod",
        coil="L1 {a} c 500u IC=0\nRl c {b} 0.4",
        switch="S1 {a} {b} err 0 loop",
        valve="D5 {a} {b} dmod",
        capacitor=f"Cbus {{a}} {{b}} 2m IC={BUS}",
        load="Bload {a} {b} I = V(load) / max(V(bus), 100)",
    )
    t, (bus, vin, i_mains, coil, switch, valve, cap, load) = spice(f"""* boost with a current loop, constant-power load
Vw w 0 SIN(0 1 50)
Vm mains 0 {step(*mains, at * HALF)}
Vr ref 0 {step(*amps, follow * HALF)}
Vp load 0 {step(*watts, at * HALF)}
{parts}
* Stands for losses these models do not have, in the iron and while switching.
Rrest bus 0 3.2k
* On while the coil current is more than 1.5 A below the wanted sine, off when 1.5 A above.
Berr err 0 V = V(ref) * 1.41421356 * abs(V(w)) - i(Vi_coil)
Rerr err 0 1k
.model loop SW(Ron=60m Roff=10meg Vt=0 Vh=1.5)
.model dmod D(Is=1e-6 N=2 Rs=20m)
.options reltol=1e-3
.tran 50n {n * HALF} 0 50n UIC
.control
run
wrdata out.txt v(bus) v(l,n) i(Vi_mains) i(Vi_coil) i(Vi_switch) i(Vi_valve) i(Vi_capacitor) i(Vi_load)
quit
.endc
.end
""", 8)
    moments = []
    for k in range(n):
        for part in (0.25, 0.5, 0.75):
            mid = (k + part) * HALF
            # A step in the middle of the half cycle: look just after it.
            near = (t > mid) & (t < mid + 3e-4)
            row = {name: round(integral(t[near], y[near]) / (t[near][-1] - t[near][0]), 3)
                   for name, y in dict(mains=-i_mains, coil=coil, switch=switch, valve=valve, capacitor=cap, load=load, bus=bus).items()}
            moments.append(dict(t=k + part + 0.015, **row))
    late = t > (n - 2) * HALF
    p_in = integral(t[late], (-vin * i_mains)[late]) / (2 * HALF)
    p_out = integral(t[late], (bus * load)[late]) / (2 * HALF)
    gained = 1e-3 * (bus[-1] ** 2 - np.interp((n - 2) * HALF, t, bus) ** 2) / (2 * HALF)
    a = (integral(t[late], i_mains[late] ** 2) / (2 * HALF)) ** 0.5
    return dict(watts=watts, mains=mains, amps=amps, at=at, follow=follow,
                ends=[float(np.interp(k * HALF, t, bus)) for k in range(1, n + 1)],
                lowest=float(bus.min()), highest=float(bus.max()), moments=moments,
                powerFactor=p_in / mains[1] / a, efficiency=float((p_out + gained) / p_in))


if __name__ == "__main__":
    sym = lambda *half: [*half, *half[::-1]]
    shapes = [sym(0, 0, 0, 0.1), sym(0, 0, 0, 0.18), sym(0.14, 0.14, 0.14, 0.14), sym(0.26, 0.215, 0.17, 0.14),
              sym(0.3, 0.3, 0.2, 0.05), sym(0.1, 0.24, 0.18, 0.15), sym(0.15, 0.15, 0.15, 0.26)]
    # The settings of the game that keep the bus steady, and some that do not.
    events = [
        ([1200, 2400], [220, 220], [5.8, 11.6], 1.5, 2),
        ([1200, 2400], [220, 220], [5.8, 10.4], 1.5, 2),
        ([2400, 1400], [220, 220], [11.6, 6.8], 1.5, 2),
        ([2600, 2600], [220, 187], [12.6, 14.8], 2, 3),
        ([2600, 2600], [220, 187], [12.6, 12.6], 2, 3),
    ]
    with ThreadPoolExecutor(os.cpu_count()) as ex:
        a, b = ex.map(shape, shapes), ex.map(event, events)
        out = dict(netlist=NETLIST, shapes=list(a), events=list(b))
    Path(HERE, "reference.json").write_text(json.dumps(out) + "\n")
    for s in out["shapes"]:
        print(s["duties"][:4], *(f"{k}={s[k]:.3f}" for k in ("watts", "amps", "powerFactor", "peak")), s["slices"][:4])
    for s in out["events"]:
        print([round(v, 1) for v in s["ends"]], *(f"{k}={s[k]:.3f}" for k in ("lowest", "highest", "powerFactor", "efficiency")))
