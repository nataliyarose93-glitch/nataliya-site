"""ngspice reference for the level 5 game: `python3 sim/buck/run.py`.

A switch, a coil and a diode on three spots that share node x: `in` to battery plus, `out` to the
load, `low` to battery minus. Runs all six arrangements with the diode both ways round, and sweeps
the working ones. `waves` is one settled cycle of them, `starts` the first cycle of every arrangement: the
two kinds of picture on the scope in the game. The switch has no breakdown, so a spike is only as high as
the stray capacitance allows. Values are generic.
"""
import json
import os
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from itertools import permutations
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
L, C, R, F = 120e-6, 100e-6, 24.0, 100e3
SPOTS = ("in", "out", "low")
NODE = {"in": "plus", "out": "out", "low": "0"}
WORKING = {
    "buck": (("switch", "coil", "valve"), False),
    "boost": (("coil", "valve", "switch"), False),
    "inverting": (("switch", "valve", "coil"), True),
}


def parts_of(layout, turned):
    """The three parts as (kind, from, to). A sense source in each measures current away from `from`."""
    out = []
    for spot, part in zip(SPOTS, layout):
        a, b = (NODE[spot], "x") if spot != "out" else ("x", NODE[spot])
        if part == "valve" and turned:
            a, b = b, a
        out.append((part, a, b))
    return out


def deck(layout, turned, vin, duty, tstop, tsave, out0):
    t = 1 / F
    lines = []
    for i, (part, a, b) in enumerate(parts_of(layout, turned)):
        lines.append(f"Vs{i} {a} m{i} 0")
        lines.append({
            "switch": f"S1 m{i} {b} g 0 smod",
            "coil": f"L1 m{i} c {L} IC=0\nRl c {b} 80m",
            "valve": f"D1 m{i} {b} dmod",
        }[part])
    return f"""* three parts around node x
Vb b 0 {vin}
Rb b plus 5m
{chr(10).join(lines)}
Cx x 0 200p IC=0
Co out 0 {C} IC={out0}
Rload out 0 {R}
Vg g 0 PULSE(0 1 0 20n 20n {duty * t - 20e-9} {t})
.model smod SW(Ron=20m Roff=100meg Vt=0.5 Vh=0.01)
.model dmod D(Is=1e-6 N=1.05 Rs=15m)
.options reltol=1e-3 method=gear
.tran 40n {tstop} {tsave} 40n UIC
.control
run
wrdata out.txt v(out) v(x) i(Vs0) i(Vs1) i(Vs2) i(Vb) i(L1)
quit
.endc
.end
"""


def run(layout, turned, vin, duty, cycles, keep, out0=0):
    t = 1 / F
    with tempfile.TemporaryDirectory() as d:
        Path(d, "deck.cir").write_text(deck(layout, turned, vin, duty, cycles * t, (cycles - keep) * t, out0))
        r = subprocess.run(["ngspice", "-b", "deck.cir"], cwd=d, capture_output=True, text=True)
        if not Path(d, "out.txt").exists():
            raise RuntimeError(r.stdout[-1500:] + r.stderr[-1500:])
        m = np.loadtxt(Path(d, "out.txt"))
    return m[:, 0], dict(zip(("out", "x", "in_a", "out_a", "low_a", "vb", "coil"), (m[:, k] for k in range(1, 15, 2))))


def mean(t, y):
    return float(np.sum((y[1:] + y[:-1]) / 2 * np.diff(t)) / (t[-1] - t[0]))


def arrangement(job):
    """Half on, half off, from a cold start: what a player gets when they press the button."""
    layout, turned = job
    t, y = run(layout, turned, 12.0, 0.5, 600, 600)
    late = t > t[-1] * 0.95
    phase = (t * F) % 1
    on, off = late & (phase > 0.1) & (phase < 0.45), late & (phase > 0.6) & (phase < 0.95)
    parts = parts_of(layout, turned)
    against = {s: -1 if turned and part == "valve" else 1 for s, part in zip(SPOTS, layout)}
    arm = lambda s, when: round(against[s] * float(y[f"{s}_a"][when].mean()), 3) + 0.0
    return dict(
        parts=list(layout),
        turned=turned,
        volts=mean(t[late], y["out"][late]),
        battery_amps=float((-y["vb"][late]).max()),
        spike=float(np.abs(y["x"]).max()),
        # Connections as (part, from, to), to check the drawing in the game against.
        netlist=[["battery", "plus", "0"], *parts, ["capacitor", "out", "0"], ["load", "out", "0"]],
        # Average current with the switch on and off: from plus to x, from x to out, from minus to x.
        on={s: arm(s, on) for s in SPOTS},
        off={s: arm(s, off) for s in SPOTS},
    )


def samples(t, y, layout, turned):
    """Reads moments of one cycle, with currents signed as in `arrangement`."""
    against = {s: -1 if turned and part == "valve" else 1 for s, part in zip(SPOTS, layout)}
    return lambda phases, cycle: [
        dict(
            phase=round(p, 4),
            node=round(float(np.interp((cycle + p) / F, t, y["x"])), 4),
            coil=round(abs(float(np.interp((cycle + p) / F, t, y["coil"]))), 4),
            volts=round(float(np.interp((cycle + p) / F, t, y["out"])), 4),
            **{s: round(against[s] * float(np.interp((cycle + p) / F, t, y[f"{s}_a"])), 4) + 0.0 for s in SPOTS},
        )
        for p in phases
    ]


def wave(job):
    kind, vin, duty = job
    layout, turned = WORKING[kind]
    t, y = run(layout, turned, vin, duty, 3000, 4)
    phases = [duty * k for k in (0.06, 0.25, 0.5, 0.75, 0.94)] + [duty + (1 - duty) * k for k in (0.06, 0.25, 0.5, 0.75, 0.94)]
    return dict(kind=kind, vin=vin, duty=duty, samples=samples(t, y, layout, turned)(phases, 2997))


def start(job):
    """From rest. Where switch and valve lead straight to the output, the rush that fills the capacitor is over."""
    layout, turned = job
    filled = layout[2] == "coil" and not turned
    t, y = run(layout, turned, 12.0, 0.5, 2, 2, 11.62 if filled else 0)
    return dict(parts=list(layout), turned=turned, samples=samples(t, y, layout, turned)((0.1, 0.25, 0.45, 0.501, 0.75, 0.95), 0))


def point(job):
    kind, vin, duty = job
    layout, turned = WORKING[kind]
    t, y = run(layout, turned, vin, duty, 3000, 20)
    return dict(kind=kind, vin=vin, duty=duty, volts=mean(t, y["out"]), coil=mean(t, np.abs(y["coil"])),
                lowest=float(np.abs(y["coil"]).min()))


if __name__ == "__main__":
    layouts = [(p, turned) for p in permutations(("switch", "coil", "valve")) for turned in (False, True)]
    jobs = [("buck", v, d) for v in (12.0, 18.0, 20.0) for d in (0.2, 0.3, 0.42, 0.5, 0.67, 0.75, 0.8)]
    jobs += [("boost", v, d) for v in (8.0, 9.0, 12.0) for d in (0.2, 0.33, 0.4, 0.5, 0.6, 0.7, 0.76, 0.85)]
    jobs += [("inverting", 12.0, d) for d in (0.3, 0.5, 0.6)]
    seen = [("buck", 12.0, 0.3), ("buck", 12.0, 0.5), ("buck", 12.0, 0.75), ("buck", 20.0, 0.6), ("buck", 18.0, 0.67)]
    seen += [("boost", 12.0, 0.3), ("boost", 12.0, 0.5), ("boost", 12.0, 0.6), ("boost", 8.0, 0.33), ("boost", 9.0, 0.25)]
    seen += [("inverting", 12.0, 0.5)]
    with ThreadPoolExecutor(os.cpu_count()) as ex:
        out = dict(arrangements=list(ex.map(arrangement, layouts)), points=list(ex.map(point, jobs)),
                   waves=list(ex.map(wave, seen)), starts=list(ex.map(start, layouts)))
    Path(HERE, "reference.json").write_text(json.dumps(out) + "\n")
    for a in out["arrangements"]:
        print(a["parts"], a["turned"], *(f"{k}={a[k]:.1f}" for k in ("volts", "battery_amps", "spike")),
              {k: round(v, 2) for k, v in a["on"].items()}, {k: round(v, 2) for k, v in a["off"].items()})
    for p in out["points"]:
        print(p["kind"], p["vin"], p["duty"], round(p["volts"], 2), round(p["coil"], 2), round(p["lowest"], 2))
