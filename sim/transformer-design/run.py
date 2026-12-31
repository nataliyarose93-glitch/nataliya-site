"""Reference for the transformer lesson game: `python3 sim/transformer-design/run.py`.

Needs ngspice, numpy and scipy. Three independent checks of `src/games/transformer-design/physics.ts`:

Copper at 100 C.

1. `ladder`, ngspice: the winding window cut into thin slabs from the centre leg to the outer leg.
   Line current = field times winding width, node voltage = what the flux behind it induces in a turn.
     series L     a slab, mu0 * dx * turn / width
     R to t<k>    a slab of the foil of layer k; every slab of one foil shares the terminal t<k>
     I into t<k>  the ampere turns of that foil, minus for the secondary
     I per slab   litz: the current is spread evenly, straight into the line
   Both ends are open: outside the last layer the field is zero.
2. `plane`, finite volumes: the same window in two dimensions, with the bare margins at both ends of
   the layers. The core is a perfect magnetic conductor.
   `fringe`, same solver: the extra heat from the field of the air gap.
3. `llc`, ngspice: the converter at resonance, for the winding currents and the volts on the winding.
     bridge: square wave of +-400 V, a - Cr - Lr - m, Lm and the primary (dot at m) from m to 0
     secondary dot at x: D1 x out, D2 y out, D3 0 x, D4 0 y (anode first), Co and load from out to 0
     The two sides share node 0 only because ngspice needs a reference.

All values are generic. `plane` also puts one strand into an even field.
"""
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu

HERE = Path(__file__).parent
MU0 = 4e-7 * np.pi
SIGMA = 1 / (1.72e-8 * (1 + 0.00393 * 80))
F = 100e3
W = 2 * np.pi * F
TURN, WIDTH, MARGIN = 85e-3, 24.7e-3, 4e-3
DEPTH = 9.7e-3
FOIL, FILM, STRAND, FILL = 0.3e-3, 0.1e-3, 0.1e-3, 0.4
AMPS = np.pi / (2 * np.sqrt(2)) * 62.5
RATIO = 8
LM = 125e-6


def spice(deck, name="out.txt"):
    with tempfile.TemporaryDirectory() as d:
        Path(d, "deck.cir").write_text(deck)
        r = subprocess.run(["ngspice", "-b", "deck.cir"], cwd=d, capture_output=True, text=True, check=False)
        if not Path(d, name).exists():
            raise SystemExit(r.stdout[-3000:] + r.stderr[-3000:])
        return np.loadtxt(Path(d, name))


def stack(order, paper):
    """(kind, sign, thickness) from the centre leg outwards; kind 'air' for insulation."""
    n = len(order) // 2
    litz = 6e-3 / n - FOIL
    out = []
    for i, k in enumerate(order):
        if i:
            out.append(("air", 0, paper if order[i - 1] != k else FILM))
        out.append((k, 1 if k == "p" else -1, litz if k == "p" else FOIL))
    return out


def ladder(order, paper):
    lines, probes = ["* winding window", "Rref n0 0 1g"], []
    node, amps = 0, AMPS

    def coil(dx):
        nonlocal node
        lines.append(f"L{node} n{node} n{node + 1} {MU0 * dx * TURN / WIDTH}")
        node += 1

    for k, (kind, sign, thick) in enumerate(stack(order, paper)):
        m = {"air": 2, "p": 24, "s": 40}[kind]
        dx = thick / m
        for j in range(m):
            coil(dx / 2)
            if kind == "s":
                lines.append(f"R{node} t{k} n{node} {TURN / (SIGMA * WIDTH * dx)}")
            if kind == "p":
                lines.append(f"I{node} 0 n{node} AC {sign * amps / m}")
                probes.append((f"n{node}", sign * amps / m))
            coil(dx / 2)
        if kind == "s":
            lines.append(f"It{k} 0 t{k} AC {sign * amps}")
            probes.append((f"t{k}", sign * amps))
    saved = " ".join(f"vr({n}) vi({n})" for n, _ in probes)
    deck = "\n".join(lines) + f"\n.ac lin 1 {F} {F}\n.control\nset numdgt=12\nset wr_singlescale\nrun\nwrdata out.txt {saved}\nquit\n.endc\n.end\n"
    row = spice(deck).ravel()[1:]
    power = sum((row[2 * i] + 1j * row[2 * i + 1]) * a for i, (_, a) in enumerate(probes))
    return dict(order=order, paper=paper * 1e3, foil=power.real, leakage=power.imag / W / (AMPS / RATIO) ** 2)


def edges(spans):
    out = [spans[0][0]]
    for a, b, m, graded in spans:
        u = np.linspace(0, 1, m + 1)[1:]
        if graded:
            u = (1 - np.cos(np.pi * u)) / 2
        out += list(a + (b - a) * u)
    return np.array(out)


def solve(xe, ye, sigma, spread, foils, wall=(0.0, 0.0)):
    """Vector potential on a grid of cells. `spread` is a given current density, `foils` a list of
    (cells, amps): each foil finds its own field so that it carries exactly that current. `wall` is
    the field along the left and the right edge, in A/m."""
    nx, ny = len(xe) - 1, len(ye) - 1
    dx, dy = np.diff(xe), np.diff(ye)
    area = np.outer(dx, dy)
    idx = np.arange(nx * ny).reshape(nx, ny)
    rows, cols, vals = [idx.ravel()], [idx.ravel()], [(1j * W * MU0 * sigma * area).ravel()]
    for a, b, g in ((idx[:-1], idx[1:], np.outer(2 / (dx[:-1] + dx[1:]), dy)), (idx[:, :-1], idx[:, 1:], np.outer(dx, 2 / (dy[:-1] + dy[1:])))):
        for r, c, v in ((a, a, g), (b, b, g), (a, b, -g), (b, a, -g)):
            rows.append(r.ravel()), cols.append(c.ravel()), vals.append(v.ravel() + 0j)
    lu = splu(coo_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols)))).tocsc())
    given = MU0 * spread * area + 0j
    given[0] += wall[0] * MU0 * dy
    given[-1] -= wall[1] * MU0 * dy
    base = lu.solve(given.ravel()).reshape(nx, ny)
    each = [lu.solve((MU0 * SIGMA * mask * area).ravel() + 0j).reshape(nx, ny) for mask, _ in foils]
    carried = lambda pot, mask: (-1j * W * SIGMA * pot[mask] * area[mask]).sum()
    m = np.array([[carried(e, mask) + (SIGMA * area[mask].sum() if k == n else 0) for n, e in enumerate(each)] for k, (mask, _) in enumerate(foils)])
    field = np.linalg.solve(m, np.array([amps - carried(base, mask) for mask, amps in foils]))
    return base + sum(f * e for f, e in zip(field, each)), field, area


def plane(order, paper):
    parts = stack(order, paper)
    spans, at, where = [], 0.0, []
    for kind, sign, thick in parts:
        spans.append((at, at + thick, {"air": 4, "p": 12, "s": 16}[kind], kind == "s"))
        where.append((kind, sign, at, at + thick))
        at += thick
    spans.append((at, DEPTH, 8, False))
    xe = edges(spans)
    ye = edges([(0, MARGIN, 24, True), (MARGIN, MARGIN + WIDTH, 120, True), (MARGIN + WIDTH, 2 * MARGIN + WIDTH, 24, True)])
    x, y = (xe[1:] + xe[:-1]) / 2, (ye[1:] + ye[:-1]) / 2
    inside = (y > MARGIN) & (y < MARGIN + WIDTH)
    sigma, spread = np.zeros((2, len(x), len(y)))
    foils = []
    for kind, sign, a, b in where:
        mask = np.outer((x > a) & (x < b), inside)
        if kind == "p":
            spread[mask] = sign * AMPS / ((b - a) * WIDTH)
        if kind == "s":
            sigma[mask] = SIGMA
            foils.append((mask, sign * AMPS))
    pot, field, area = solve(xe, ye, sigma, spread, foils)
    j = spread.astype(complex)
    foil = 0
    for (mask, _), e in zip(foils, field):
        j[mask] = SIGMA * (e - 1j * W * pot[mask])
        foil += TURN * (np.abs(j[mask]) ** 2 * area[mask]).sum() / SIGMA
    energy = np.real((pot * np.conj(j) * area).sum()) * TURN
    hx = np.gradient(pot, x, axis=0) / MU0
    hy = np.gradient(pot, y, axis=1) / MU0
    h2 = np.abs(hx) ** 2 + np.abs(hy) ** 2
    litz = spread != 0
    eddy = TURN * (h2[litz] * area[litz]).sum() * FILL * SIGMA * (W * MU0 * STRAND) ** 2 / 16
    return dict(order=order, paper=paper * 1e3, foil=foil, eddy=eddy, leakage=energy / (AMPS / RATIO) ** 2)


def fringe(order, paper, gap):
    """What the air gap in the centre leg adds. The ampere turns of the magnetising current all drop
    across the gap, so its field bulges into the nearest layers. The magnetising current is a quarter
    period away from the load current, so this loss adds to that of `plane`. The foils carry no net
    current here. The former keeps the first layer 1.2 mm away from the leg."""
    n = len(order) // 2
    turns = RATIO * RATIO * 49 / (4 * LM * F) / np.sqrt(3) * n
    at, end = 1.2e-3, 2 * MARGIN + WIDTH
    spans, where = [(0, at, 12, False)], []
    for kind, _, thick in stack(order, paper):
        spans.append((at, at + thick, {"air": 4, "p": 12, "s": 16}[kind], kind == "s"))
        where.append((kind, at, at + thick))
        at += thick
    spans.append((at, max(DEPTH, at + 2e-4), 8, False))
    lo, hi = (end - gap) / 2, (end + gap) / 2
    xe = edges(spans)
    ye = edges([(0, MARGIN, 12, True), (MARGIN, lo - gap, 30, False), (lo - gap, lo, 16, True), (lo, hi, 24, True),
                (hi, hi + gap, 16, True), (hi + gap, end - MARGIN, 30, False), (end - MARGIN, end, 12, True)])
    x, y = (xe[1:] + xe[:-1]) / 2, (ye[1:] + ye[:-1]) / 2
    inside = (y > MARGIN) & (y < end - MARGIN)
    sigma, spread = np.zeros((2, len(x), len(y)))
    foils = []
    for kind, a, b in where:
        mask = np.outer((x > a) & (x < b), inside)
        if kind == "p":
            spread[mask] = turns / n / ((b - a) * WIDTH)
        if kind == "s":
            sigma[mask] = SIGMA
            foils.append((mask, 0.0))
    pot, field, area = solve(xe, ye, sigma, spread, foils, (np.where((y > lo) & (y < hi), -turns / gap, 0.0), 0.0))
    foil = [TURN * (np.abs(SIGMA * (e - 1j * W * pot[m])) ** 2 * area[m]).sum() / SIGMA for (m, _), e in zip(foils, field)]
    h2 = np.abs(np.gradient(pot, x, axis=0) / MU0) ** 2 + np.abs(np.gradient(pot, y, axis=1) / MU0) ** 2
    litz = spread != 0
    eddy = TURN * (h2[litz] * area[litz]).sum() * FILL * SIGMA * (W * MU0 * STRAND) ** 2 / 16
    return dict(order=order, paper=paper * 1e3, foil=sum(foil), eddy=eddy)


def strand():
    """Loss of one round strand in an even field of 1 A/m rms, over the thin-wire formula."""
    box, r = 8 * STRAND, STRAND / 2
    e = edges([(-box, -r * 1.2, 40, False), (-r * 1.2, r * 1.2, 96, False), (r * 1.2, box, 40, False)])
    c = (e[1:] + e[:-1]) / 2
    mask = np.hypot(*np.meshgrid(c, c, indexing="ij")) < r
    pot, field, area = solve(e, e, mask * SIGMA, np.zeros(mask.shape), [(mask, 0.0)], (1.0, 1.0))
    j = SIGMA * (field[0] - 1j * W * pot[mask])
    loss = (np.abs(j) ** 2 * area[mask]).sum() / SIGMA
    return loss / (area[mask].sum() * SIGMA * (W * MU0 * STRAND) ** 2 / 16)


def llc():
    t = 1 / 100.66e3
    deck = f"""* LLC at resonance
V1 a 0 PULSE(-400 400 0 20n 20n {t / 2 - 20e-9} {t})
Cr a b 100n
Lr b m 25u
Lp m 0 {LM}
Ls x y {LM / 64}
K1 Lp Ls 0.99999
D1 x out dr
D2 y out dr
D3 0 x dr
D4 0 y dr
Rx x 0 10k
Ry y 0 10k
Co out 0 2m IC=48
Rl out 0 0.768
.model dr D(Is=1e-3 N=0.5 Rs=1m)
.options reltol=1e-4 method=gear
.tran 10n 2m {2e-3 - 20 * t} 10n UIC
.control
run
linearize v(out) i(Lr) i(Ls) v(x) v(y)
let vw=v(x)-v(y)
wrdata out.txt i(Lr) i(Ls) v(out) vw
quit
.endc
.end
"""
    m = spice(deck)
    rms = lambda c: float(np.sqrt((m[:, c] ** 2).mean()))
    volts = m[:, 7]
    flux = np.cumsum(volts) * (m[1, 0] - m[0, 0])
    # One period from where the winding voltage turns positive: the primary current, and the flux linked by the secondary.
    at = m[:, 0] - m[0, 0]
    linked = flux - (flux.max() + flux.min()) / 2
    first = at[np.argmin(np.where((at > t) & (at < 2 * t), linked, np.inf))]
    pick = lambda values, k: round(float(np.interp(first + k / 40 * t, at, values)), 9)
    period = [dict(share=k / 40, amps=pick(m[:, 1], k), linked=pick(linked, k)) for k in range(40)]
    return dict(primary=rms(1), secondary=rms(3), volts=float(m[:, 5].mean()), swing=float(flux.max() - flux.min()) / 2, period=period)


if __name__ == "__main__":
    coils = [(o, d * 1e-3) for o, d in [
        ("pppsss", 0.4), ("ppssps", 0.4), ("ppsssp", 0.4), ("psspps", 0.4), ("pppsss", 0.9), ("ppss", 0.4), ("pssp", 0.4),
        ("ppppssss", 0.4), ("pppsspss", 0.4), ("pppssssp", 0.4), ("ppspspss", 0.4), ("ppsssspp", 0.4), ("ppssspps", 0.4),
        ("pssppssp", 0.4), ("pssppsps", 0.4), ("pspspsps", 0.1), ("ppppssss", 1.2), ("pppsspss", 0.6),
        ("pppppsssss", 0.4), ("ppppppssssss", 0.4),
    ]]
    # The arrangements that meet the heat and leakage of a task, with the gap that task gives.
    near_gap = [("psspps", 0.5, 1.41), ("pspssp", 0.5, 1.41), ("pspsps", 0.5, 1.41), ("psspsp", 0.5, 1.41),
                *[(o, 0.5, 3.13) for o in ("pppssssp", "pppsssps", "pspppsss", "pssssppp")],
                *[(o, 0.5, 3.13) for o in ("pssppssp", "ppsspssp", "ppssspps", "psppsssp", "pspssspp", "psspppss", "psspsspp", "psssppps", "psssppsp", "ppssspsp")],
                *[(o, 0.5, 3.13) for o in ("ppsssspp", "ppssppss", "ppspsssp", "pssspspp")],
                *[(o, 0.5, 1.41) for o in ("ppsssp", "pssspp", "ppssps", "psppss")],
                ("pppsspss", 0.6, 3.13), ("ppsppsss", 0.6, 3.13)]
    other = lambda o: o.translate(str.maketrans("ps", "sp"))
    near_gap += [(other(o), p, g) for o, p, g in near_gap]
    out = dict(fringe=[fringe(o, p * 1e-3, g * 1e-3) for o, p, g in near_gap], ladder=[ladder(*c) for c in coils], plane=[plane(*c) for c in coils], strand=strand(), llc=llc())
    for a, b in zip(out["ladder"], out["plane"]):
        print(f"{a['order']:14}{a['paper']:.1f}  ladder {a['foil']:.2f} W {a['leakage'] * 1e6:.2f} uH   plane {b['foil']:.2f} + {b['eddy']:.2f} W {b['leakage'] * 1e6:.2f} uH")
    for r in out["fringe"]:
        print(f"{r['order']:14}{r['paper']:.1f}  the gap adds {r['foil']:.1f} + {r['eddy']:.1f} W")
    print(out["strand"], out["llc"])
    Path(HERE, "reference.json").write_text(json.dumps(out, default=float) + "\n")
