"""ngspice reference for the level 11 game: `python3 sim/spec/run.py`.

The boost converter of level 6 (`NETLIST` in `sim/pfc/run.py`, the circuit drawn in the game), twice:
- sinks: the mains falls from 220 to 176 V over eight half cycles, and below a chosen voltage the load takes less;
- outages: the mains is gone for a moment, from the lowest point of the bus on, with the capacitor under test.
Values are generic. This is a simulation only.
"""
import importlib.util
import json
import math
import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
spec = importlib.util.spec_from_file_location("pfc", HERE.parent / "pfc" / "run.py")
pfc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pfc)

HALF, BUS, MAINS, FLOOR = pfc.HALF, pfc.BUS, 220.0, 176.0
SPAN = 10
SHARE = 0.99 * 0.95
CUT = 2.25
MOST = 15.5


def pwl(points):
    return "PWL(" + " ".join(f"{t * HALF:.9g} {v:.6g}" for t, v in points) + ")"


def simulate(mains, amps, watts, farads):
    """`mains`, `amps` and `watts` are corners in half cycles. The bus, the currents and what the mains gave."""
    parts = pfc.circuit(
        mains="Bac {a} {b} V = V(w) * V(mains) * 1.41421356",
        d="D{name} {a} {b} dmod",
        coil="L1 {a} c 500u IC=0\nRl c {b} 0.4",
        switch="S1 {a} {b} err 0 loop",
        valve="D5 {a} {b} dmod",
        capacitor=f"Cbus {{a}} {{b}} {farads} IC={BUS}",
        load="Bload {a} {b} I = V(load) / max(V(bus), 100)",
    )
    # The loop, the diodes and the losses are those of `event` in `sim/pfc/run.py`.
    t, (bus, vin, i_mains, valve, cap, load) = pfc.spice(f"""* boost with a current loop, constant-power load
Vw w 0 SIN(0 1 50)
Vm mains 0 {pwl(mains)}
Vr ref 0 {pwl(amps)}
Vp load 0 {pwl(watts)}
{parts}
Rrest bus 0 3.2k
Berr err 0 V = V(ref) * 1.41421356 * abs(V(w)) - i(Vi_coil)
Rerr err 0 1k
.model loop SW(Ron=60m Roff=10meg Vt=0 Vh=1.5)
.model dmod D(Is=1e-6 N=2 Rs=20m)
.options reltol=1e-3
.tran 50n {SPAN * HALF} 0 50n UIC
.control
run
wrdata out.txt v(bus) v(l,n) i(Vi_mains) i(Vi_valve) i(Vi_capacitor) i(Vi_load)
quit
.endc
.end
""", 6)
    cycles = []
    for k in range(SPAN):
        near = (t >= k * HALF) & (t < (k + 1) * HALF)
        square = pfc.integral(t[near], i_mains[near] ** 2) / HALF
        cycles.append(dict(amps=round(math.sqrt(square), 3), watts=round(-pfc.integral(t[near], (vin * i_mains)[near]) / HALF, 1)))
    marks = np.arange(0.125, SPAN, 0.125)
    moments = []
    for m in marks:
        # Averaged over the switching.
        near = (t > (m - 0.012) * HALF) & (t < (m + 0.012) * HALF)
        mean = lambda y: pfc.integral(t[near], y[near]) / (t[near][-1] - t[near][0])
        moments.append(dict(t=float(m), **{n: round(mean(y), 3) for n, y in dict(mains=-i_mains, valve=valve, capacitor=cap, load=load, bus=bus).items()}))
    return dict(cycles=cycles, moments=moments, lowest=float(bus.min()))


def sink(job):
    knee, full = job
    grid = [k / 8 for k in range(SPAN * 8 + 1)]
    volts = lambda t: MAINS + (FLOOR - MAINS) * min(1, max(0, (t - 1) / 8))
    watts = lambda t: full * min(1, volts(t) / knee)
    run = simulate([(t, volts(t)) for t in grid], [(t, watts(t) / SHARE / volts(t)) for t in grid], [(t, watts(t)) for t in grid], 2.4e-3)
    return dict(knee=knee, watts=full, **run)


def outage(job):
    watts, lasts, farads = job
    edge = 1e-4
    back = CUT + lasts
    usual = watts / SHARE / MAINS
    # Joules that the capacitor still misses, counted at each zero crossing after the mains is back.
    arrives = lambda amps, a, b: amps * MAINS * SHARE * HALF * ((b - a) - (math.sin(2 * math.pi * b) - math.sin(2 * math.pi * a)) / (2 * math.pi))
    amps = [(0, usual), (CUT - edge, usual), (CUT, 0), (back - edge, 0), (back, MOST)]
    zero = math.floor(back) + 1
    missing = watts * HALF * zero - arrives(usual, 0, CUT) - arrives(MOST, back, zero)
    now = MOST
    for k in range(zero, SPAN):
        wanted = min(MOST, usual + max(0, missing) / HALF / MAINS / SHARE)
        amps += [(k - edge, now), (k, wanted)]
        missing -= (wanted - usual) * MAINS * SHARE * HALF
        now = wanted
    mains = [(0, MAINS), (CUT - edge, MAINS), (CUT, 0), (back - edge, 0), (back, MAINS)]
    return dict(watts=watts, lasts=lasts, farads=farads, **simulate(mains, amps, [(0, watts), (SPAN, watts)], farads))


if __name__ == "__main__":
    sinks = [(176, 3000), (206, 3000), (190, 2700)]
    outages = [(3000, 1, 1.9e-3), (3000, 1, 2.4e-3), (3000, 1, 3e-3), (2700, 2, 3.9e-3), (2800, 1.5, 3.7e-3)]
    with ThreadPoolExecutor(os.cpu_count()) as ex:
        a, b = ex.map(sink, sinks), ex.map(outage, outages)
        out = dict(sinks=list(a), outages=list(b))
    Path(HERE, "reference.json").write_text(json.dumps(out) + "\n")
    for s in out["sinks"]:
        print(s["knee"], s["watts"], [c["amps"] for c in s["cycles"]], round(s["lowest"], 1))
    for s in out["outages"]:
        print(s["watts"], s["lasts"], s["farads"], round(s["lowest"], 1), round(s["moments"][-1]["bus"], 1))
