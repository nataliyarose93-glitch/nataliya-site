"""ngspice reference for round 1 of the level 12 game: `python3 sim/safety-spacing/earth.py`.

The supply of level 6 (`NETLIST` in `sim/pfc/run.py`) at 3 kW with a 2.4 mF bus, with the neutral on earth, and an
isolated 48 V output whose negative wire is on earth. It measures the wires against earth, not against each other.
Values are generic. This is a simulation only.
"""
import importlib.util
import json
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
spec = importlib.util.spec_from_file_location("pfc", HERE.parent / "pfc" / "run.py")
pfc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pfc)

SPAN = 4
AMPS = pfc.LOAD / 220 / 0.95 / 0.99

# `primary` stands for everything between the bus and the transformer, `secondary` for everything behind it.
pfc.NETLIST = {k: v for k, v in pfc.NETLIST.items() if k != "load"} | dict(
    primary=("bus", "0"), secondary=("out", "minus"), plug=("out", "minus"), neutral=("n", "earth"), earthed=("minus", "earth"),
)


def main():
    parts = pfc.circuit(
        mains=f"Vac {{a}} {{b}} SIN(0 {220 * 2 ** 0.5} 50)",
        d="D{name} {a} {b} dmod",
        coil="L1 {a} c 500u IC=0\nRl c {b} 0.4",
        switch="S1 {a} {b} err 0 loop",
        valve="D5 {a} {b} dmod",
        capacitor=f"Cbus {{a}} {{b}} 2.4m IC={pfc.BUS}",
        primary=f"Bprimary {{a}} {{b}} I = {pfc.LOAD} / max(V(bus), 100)",
        secondary="Vout {a} {b} 48",
        plug=f"Rplug {{a}} {{b}} {48 ** 2 / pfc.LOAD}",
        neutral="Rneutral {a} {b} 0.1",
        earthed="Rearthed {a} {b} 0.1",
    )
    # ngspice counts from node 0, the bottom wire. `earth` is a node like any other, and the readings count from there.
    # The loop, the diodes and the losses are those of `event` in `sim/pfc/run.py`.
    t, (low, high, out) = pfc.spice(f"""* boost with a current loop, its neutral on earth
{parts}
Vw w 0 SIN(0 1 50)
Rrest bus 0 3.2k
Berr err 0 V = {AMPS * 2 ** 0.5} * abs(V(w)) - i(Vi_coil)
Rerr err 0 1k
.model loop SW(Ron=60m Roff=10meg Vt=0 Vh=1.5)
.model dmod D(Is=1e-6 N=2 Rs=20m)
.options reltol=1e-3 abstol=1u vntol=1m
.tran 100n {SPAN * pfc.HALF} 0 100n UIC
.control
run
let low = -v(earth)
wrdata out.txt low v(bus,earth) v(out,earth)
quit
.endc
.end
""", 3)
    volts = dict(low=low, high=high, out=out)
    moments = []
    for m in np.arange(0.05, SPAN, 0.05):
        near = (t > (m - 0.01) * pfc.HALF) & (t < (m + 0.01) * pfc.HALF)
        moments.append(dict(t=round(float(m), 2), **{k: round(pfc.integral(t[near], y[near]) / (t[near][-1] - t[near][0]), 2) for k, y in volts.items()}))
    rms = {k: round((pfc.integral(t, y ** 2) / (t[-1] - t[0])) ** 0.5, 2) for k, y in volts.items()}
    peak = {k: [round(float(y.min()), 1), round(float(y.max()), 1)] for k, y in volts.items()}
    Path(HERE, "earth.json").write_text(json.dumps(dict(netlist=pfc.NETLIST, moments=moments, rms=rms, peak=peak)) + "\n")
    print(rms, peak)


if __name__ == "__main__":
    main()
