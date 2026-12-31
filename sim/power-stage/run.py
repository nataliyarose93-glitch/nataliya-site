"""ngspice reference for the level 13 game: the bridge of level 9 with other turns and another magnetising inductance.

    python3 sim/power-stage/run.py        # needs ngspice and numpy

The circuit is `drawn` in `sim/llc/run.py`. There the magnetising inductance and the winding of the ideal transformer
are two parts already; this level also draws them as two, so its netlist names both.
"""
import importlib.util
import json
import os
from multiprocessing import Pool
from pathlib import Path

HERE = Path(__file__).parent
# turns, Lm in uH, bus, load, kHz: what the game shows, right and wrong
PERIODS = [
    # round 1: near the natural frequency, then with the chip
    (11, 125, 400, 1, 103), (8, 125, 400, 1, 103), (6, 125, 400, 1, 103),
    (7, 125, 340, 1, 103), (7, 125, 357, 0.1, 118), (7, 125, 252, 1, 67), (8, 125, 252, 1, 59.5), (6, 125, 368, 0.1, 150),
    # round 2: at 8:1
    (8, 120, 400, 1, 108.5), (8, 120, 420, 0.1, 130), (8, 120, 268, 1, 64), (8, 300, 268, 1, 50), (8, 180, 268, 1, 55),
    (8, 70, 400, 1, 106), (8, 225, 400, 1, 112), (8, 225, 420, 0.1, 150), (8, 225, 330, 1, 68), (8, 340, 420, 0.1, 150),
    # round 3: both
    (7.5, 100, 380, 1, 109), (7.5, 100, 399, 0.1, 124), (7.5, 100, 255, 1, 66), (6.5, 360, 255, 1, 50), (10, 120, 250, 1, 50),
    (6.5, 175, 320, 1, 106.5), (6.5, 175, 336, 0.1, 150), (6.5, 175, 270, 1, 69), (12, 60, 325, 1, 65),
]


def load_llc():
    spec = importlib.util.spec_from_file_location("llc", HERE.parent / "llc" / "run.py")
    llc = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(llc)
    return llc


def netlist(llc):
    """The drawing of this level: `primary` is only the winding, and `magnet` the inductance beside it."""
    nets = [[part, *n] for part, *n in llc.NETLIST] + [["magnet", "p", "b"]]
    lines = {l.split()[0]: l.split()[1:3] for l in llc.drawn(llc.BASE, 48).splitlines() if len(l.split()) > 2}
    for part, element in (("primary", "Bp"), ("magnet", "Lp")):
        assert lines[element] == next(n for p, *n in nets if p == part), part
    return nets


def one(job):
    ratio, lm, vbus, load, f = job
    llc = load_llc()
    llc.N = ratio
    return dict(ratio=ratio, **llc.period(vbus=float(vbus), lm=lm * 1e-6, load=load, f=f * 1e3))


if __name__ == "__main__":
    with Pool(os.cpu_count()) as pool:
        periods = pool.map(one, PERIODS)
    HERE.joinpath("reference.json").write_text(json.dumps(dict(periods=periods, netlist=netlist(load_llc()))) + "\n")
    print(len(periods), "periods")
