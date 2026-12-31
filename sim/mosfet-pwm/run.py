"""ngspice reference for the level 4 game: `python3 sim/mosfet-pwm/run.py`.

The converter of level 1 with a 5 V output. `points` covers other inductors and other batteries, `game`
the coils and frequencies a player can set. `netlist` is what the circuit on the screen has to match.
"""
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / "how-smps-works"))
from run import BASE, connections, netlist, run  # noqa: E402

if __name__ == "__main__":
    jobs = [
        dict(l=l * 1e-6, vin=v, duty=5 / v, f=f * 1e3)
        for l in (3.3, 6.8, 15, 33)
        for v in (8.0, 12.0, 16.0)
        for f in (200, 400, 700, 1100, 1800)
    ]
    game = [
        dict(l=l * 1e-6, duty=5 / 12, f=f * 1e3)
        for l in (8, 9, 10, 12, 18, 24)
        for f in (150, 250, 400, 550, 750, 1000)
    ]
    with ThreadPoolExecutor(os.cpu_count()) as ex:
        res = list(ex.map(lambda k: run(**k), jobs + game))
    out = dict(netlist=connections(netlist(BASE, 1, 0)), points=res[: len(jobs)], game=res[len(jobs) :])
    Path(HERE, "reference.json").write_text(json.dumps(out) + "\n")
    print(len(res), "points")
