"""ngspice reference for the level 13 game: the LLC netlist of level 9 with other parts.

    python3 sim/power-stage/run.py        # needs ngspice and numpy

The netlist is the one in `sim/llc/run.py`, with another turns ratio, magnetising inductance and
resonant capacitor. Each design runs at the frequencies the game finds for daytime, night and an
outage, and at the frequency where the game puts the top of the curve.
"""
import importlib.util
import json
import os
from multiprocessing import Pool
from pathlib import Path

HERE = Path(__file__).parent
# ratio, Lm in uH, Cr in nF, lowest bus; then kHz by day, at night, in the outage, and at the summit
DESIGNS = [
    (7.5, 180, 100, 300, 125, 255, 68, 50),
    (8, 180, 100, 300, 111, 150, 62, 48),
    (9, 180, 100, 300, 83, 94, 55, 44),
    (10, 180, 100, 300, 69, 76, 51, 42),
    (8, 60, 100, 268, 105, 115, 78, 62),
    (8, 110, 100, 268, 108, 127, 66, 54),
    (8, 150, 100, 268, 110, 139, 59, 50),
    (8, 260, 100, 268, 113, 187, 46, 44),
    (8, 360, 100, 268, 115, 235, 40, 40),
    (8.5, 90, 47, 268, 143, 156, 98, 88),
    (8, 110, 47, 268, 157, 183, 96, 86),
    (8, 80, 56, 268, 142, 158, 97, 82),
    (7.5, 70, 39, 268, 179, 209, 125, 108),
    (8.5, 125, 150, 268, 79, 90, 50, 40),
]


def one(job):
    ratio, lm, cr, vbus, load, f = job
    spec = importlib.util.spec_from_file_location("llc", HERE.parent / "llc" / "run.py")
    llc = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(llc)
    llc.N = ratio
    m = llc.measure(vbus=vbus, lm=lm * 1e-6, cr=cr * 1e-9, load=load, f=f * 1e3)
    return dict(ratio=ratio, lm=lm * 1e-6, cr=cr * 1e-9, vbus=vbus, load=load, f=f * 1e3, volts=m["vout"], amps=m["i_rms"])


if __name__ == "__main__":
    jobs = [
        (n, lm, cr, vbus, load, f)
        for n, lm, cr, low, day, night, outage, top in DESIGNS
        for vbus, load, f in ((400.0, 1.0, day), (420.0, 0.1, night), (low * 1.0, 1.0, outage), (low * 1.0, 1.0, top))
    ]
    with Pool(os.cpu_count()) as pool:
        points = pool.map(one, jobs)
    HERE.joinpath("reference.json").write_text(json.dumps(points) + "\n")
    print(len(points))
