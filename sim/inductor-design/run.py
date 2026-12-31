"""ngspice reference for level 17: `python3 sim/inductor-design/run.py` (needs ngspice, numpy).

The whole circuit of the drawing over half a mains cycle, 1000 switching cycles: bridge, saturating coil,
switch, diode, a 400 V bus with its capacitor, and the load. A control loop at a fixed 100 kHz keeps the
average coil current in the shape of the mains. The parts and nodes are those of `sim/pfc/run.py`.
Values are generic. This is a simulation only.
"""
import json
import math
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parent / "pfc"))
from run import NETLIST, circuit, integral, spice  # noqa: E402

MU0 = 4e-7 * math.pi
MUR, KNEE = 2200, 0.013
F = 100e3
HALF = 10e-3
BUS = 400.0
EFFICIENCY = 0.97
AREA = 196e-6
PATH = dict(TALL=88e-3, LOW=77e-3)


def gap_share(gap):
    """Ampere-turns the gap takes for one tesla."""
    return gap * AREA / (MU0 * (math.sqrt(AREA) + gap) ** 2)


def run(job):
    core, turns, gap, vac, watts, celsius = job
    crest = math.sqrt(2) * watts / (EFFICIENCY * vac)
    volts = math.sqrt(2) * vac
    b0 = 0.419 + 1.33e-3 * (100 - celsius)
    henries = turns**2 * AREA / (PATH[core] / (MU0 * MUR) + gap_share(gap))
    # The loop crosses over at 8 kHz, whatever the coil.
    gain = 2 * math.pi * 8e3 * henries / BUS
    parts = circuit(
        mains=f"Vac {{a}} {{b}} SIN(0 {volts} 50)",
        d="D{name} {a} {b} dmod",
        # One volt on `flux` is one tesla.
        coil=f"""Bfield {{a}} {{b}} I = (V(h)*{PATH[core]}+V(flux)*{gap_share(gap)})/{turns}
Rcoil {{a}} {{b}} 1e6
Gflux 0 flux {{a}} {{b}} 1
Cflux flux 0 {turns * AREA} IC=0
Rflux flux 0 1e12
Bx kx 0 V = (abs(V(flux))-{b0})/{KNEE}
Bh h 0 V = sgn(V(flux))*(abs(V(flux))/{MUR}+{(1 - 1 / MUR) * KNEE}*(V(kx)>30 ? V(kx) : ln(1+exp(min(V(kx),30)))))/{MU0}""",
        # The capacitance of a real switch. Without it the voltage at the coil would jump.
        switch="S1 {a} {b} gate 0 smod\nCsw {a} {b} 200p",
        valve="D5 {a} {b} dmod",
        capacitor=f"Cbus {{a}} {{b}} 1m IC={BUS}",
        load=f"Rload {{a}} {{b}} {BUS ** 2 / watts}",
    )
    t, (coil, switch, valve, flux, bus) = spice(f"""* boost with a coil that saturates
{parts}
Vsaw saw 0 PULSE(0 1 0 {1 / F - 2e-9} 1n 1n {1 / F})
Bref ref 0 V = {crest}*abs(sin({2 * math.pi * 50}*time))
Bint 0 int I = V(ref)-i(Vi_coil)
Cint int 0 {1 / (2 * math.pi * 1.5e3 * gain)} IC=0
Rint int 0 1e9
Bg g 0 V = V(saw) < 1-abs(V(l,n))/{BUS}+{gain}*(V(ref)-i(Vi_coil))+V(int) ? 1 : 0
Rg g gate 100
Cg gate 0 100p
.model smod SW(Ron=20m Roff=10meg Vt=0.5 Vh=0.01)
.model dmod D(Is=1e-6 N=0.5 Rs=5m)
.options reltol=2e-3 abstol=1e-6 vntol=1e-4 chgtol=1e-12 method=gear cshunt=1e-12
.tran 50n {HALF} 0 50n UIC
.control
run
wrdata out.txt i(Vi_coil) i(Vi_switch) i(Vi_valve) v(flux) v(bus)
quit
.endc
.end
""", 5)
    if t[-1] < 0.999 * HALF:
        raise RuntimeError(f"{job} stopped at {t[-1] * 1e3:.2f} ms")
    cycles = []
    for share in (0.1, 0.2, 0.3, 0.4, 0.5):
        # Six cycles round that moment: enough to even out what the loop still corrects.
        near = (t >= share * HALF - 3 / F) & (t < share * HALF + 3 / F)
        mean = integral(t[near], coil[near]) / (t[near][-1] - t[near][0])
        cycles.append(dict(share=share, mean=round(mean, 3), low=round(float(coil[near].min()), 3), high=round(float(coil[near].max()), 3),
                           flux=round(float(flux[near].max()), 4)))
    # Three cycles at the top of the mains, each branch, from the moment the switch closes.
    top = t[(t > 0.5 * HALF - 1.5 / F)]
    start = top[np.argmax((np.interp(top, t, switch) > 0.1))]
    zoom = [dict(at=round(float(k), 3), **{name: round(float(np.interp(start + k / F, t, y)), 2) for name, y in dict(coil=coil, switch=switch, valve=valve).items()})
            for k in np.arange(0.06, 3, 0.12)]
    return dict(core=core, turns=turns, gap=gap, vac=vac, watts=watts, celsius=celsius, cycles=cycles, zoom=zoom,
                peak=round(float(coil.max()), 3), rms=round(math.sqrt(integral(t, coil**2) / HALF), 4),
                mean=round(integral(t, coil) / HALF, 4), bus=[round(float(bus.min()), 1), round(float(bus.max()), 1)])


if __name__ == "__main__":
    jobs = [
        ("TALL", 27, 2.8e-3, 176, 1500, 81),
        ("TALL", 27, 2.8e-3, 220, 1500, 70),
        ("TALL", 36, 2.8e-3, 176, 1500, 100),
        ("TALL", 18, 2.8e-3, 176, 1500, 100),
        ("TALL", 12, 2.8e-3, 176, 1500, 90),
        ("TALL", 27, 1.4e-3, 176, 1500, 90),
        ("LOW", 24, 2.8e-3, 176, 1500, 97),
        ("TALL", 27, 3.5e-3, 176, 1800, 95),
    ]
    with ThreadPoolExecutor(os.cpu_count()) as ex:
        runs = list(ex.map(run, jobs))
    Path(HERE, "reference.json").write_text(json.dumps(dict(netlist=NETLIST, runs=runs)) + "\n")
    for r in runs:
        print(*(r[k] for k in ("core", "turns", "gap", "vac", "watts", "peak", "rms", "mean", "bus")))
        print("   ", [(c["share"], c["mean"], c["low"], c["high"], c["flux"]) for c in r["cycles"]])
