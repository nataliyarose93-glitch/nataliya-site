"""ngspice reference for the bridge lesson game: `python3 sim/bridge/run.py`.

Full bridge, checked pin by pin (a dot marks the pin named first in each winding):
  S1 bus a   S2 a 0   left leg, upper and lower switch; D1..D4 across them, anode at the lower node
  S3 bus b   S4 b 0   right leg
  Lp a m, Lk m b      primary, dot at a, and its leakage
  Ls1 x ct, Ls2 ct y  secondary in two halves, dots at x and at ct
  D5 x r, D6 y r      rectifiers, anodes at the winding
  Lo r out, Co, Rl    filter and load, back to ct, the output minus
S1 and S4 push together, then S3 and S2. The secondary returns to ct, tied to 0 through 1 Mohm only
because ngspice needs a reference. The real thing is isolated.

One leg: two MOSFETs with their own gate resistors, 8 A drawn from the middle, and a small stray
inductance in the bus. It shows when both conduct at once. All values are generic.
"""
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent


#: The power path of the full bridge, for the check of the drawing. First pin of a winding is its dot, of a
#: diode its anode. `bridge` and `mosfets` add body diodes, leakage, snubbers and Rref.
NETLIST = [
    ["bus", "bus", "0"],
    ["s1", "bus", "a"], ["s2", "a", "0"], ["s3", "bus", "b"], ["s4", "b", "0"],
    ["primary", "a", "b"], ["upperHalf", "x", "ct"], ["lowerHalf", "ct", "y"],
    ["upperDiode", "x", "r"], ["lowerDiode", "y", "r"],
    ["coil", "r", "out"], ["capacitor", "out", "ct"], ["load", "out", "ct"],
]


def check_netlist(deck):
    """NETLIST is what the deck says, with the leakage inductance in the primary's branch taken as a wire."""
    names = dict(bus="Vb", s1="S1", s2="S2", s3="S3", s4="S4", primary="Lp", upperHalf="Ls1", lowerHalf="Ls2",
                 upperDiode="D5", lowerDiode="D6", coil="Lo", capacitor="Co", load="Rl")
    lines = {l.split()[0]: l.split()[1:3] for l in deck.splitlines() if len(l.split()) > 2}
    assert lines["Lk"] == ["m", "b"]
    for part, *nets in NETLIST:
        assert [{"m": "b"}.get(n, n) for n in lines[names[part]]] == nets, part


def spice(deck, columns):
    with tempfile.TemporaryDirectory() as d:
        Path(d, "deck.cir").write_text(deck)
        r = subprocess.run(["ngspice", "-b", "deck.cir"], cwd=d, capture_output=True, text=True, check=False)
        if not Path(d, "out.txt").exists():
            raise SystemExit(r.stdout[-2000:] + r.stderr[-2000:])
        m = np.loadtxt(Path(d, "out.txt"))
    return [m[:, 0]] + [m[:, 2 * i + 1] for i in range(columns)]


def bridge(ratio, dead, f, bus=400):
    """`dead` is the time both pairs are really open: the ideal switches here open at once."""
    T = 1 / f
    lp = 1e-3
    ls = lp / ratio**2
    on = T / 2 - dead
    guess = bus / ratio * (1 - 2 * dead * f)
    deck = f"""* full bridge
Vb bus 0 {bus}
S1 bus a g1 0 smod
S2 a 0 g2 0 smod
S3 bus b g2 0 smod
S4 b 0 g1 0 smod
D1 a bus body
D2 0 a body
D3 b bus body
D4 0 b body
Ca a 0 100p
Cb b 0 100p
Lp a m {lp}
Lk m b 0.2u
Ls1 x ct {ls}
Ls2 ct y {ls}
K1 Lp Ls1 1
K2 Lp Ls2 1
K3 Ls1 Ls2 1
D5 x r rect
D6 y r rect
Rs1 x ct 2k
Rs2 y ct 2k
Lo r out 10u IC=62
Co out ct 200u IC={guess}
Rl out ct 0.768
Rref ct 0 1meg
V1 g1 0 PULSE(0 1 0 2n 2n {on} {T})
V2 g2 0 PULSE(0 1 {T / 2} 2n 2n {on} {T})
.model smod SW(Ron=20m Roff=10meg Vt=0.5 Vh=0.05)
.model body D(Is=1e-9 N=1 Rs=10m)
.model rect D(Is=1e-6 N=1.3 Rs=2m)
.options reltol=2e-3 method=gear
.tran 10n 1.5m 1.4m 5n UIC
.control
run
linearize v(out) v(ct) v(a) v(b) v(r) i(Lo) i(Lk)
let vo = v(out)-v(ct)
let vp = v(a)-v(b)
let vr = v(r)-v(ct)
wrdata out.txt vo vp vr i(Lo) i(Lk)
quit
.endc
.end
"""
    check_netlist(deck)
    t, vo, vp, vr, il, ip = spice(deck, 5)
    return dict(ratio=ratio, dead=dead, f=f, bus=bus, volts=float(vo.mean()), push=float(np.abs(vp).max()), **stretches(t, T, dead, vp, vr, il, ip))


def stretches(t, T, dead, vp, vr, il, ip):
    """Means over the middle of push, gap, push back and gap, as the game draws them. Ringing averages out."""
    x = (t - t[0]) % T
    on = T / 2 - dead
    parts = [(0, on), (on, T / 2), (T / 2, T / 2 + on), (T / 2 + on, T)]
    middle = [(x > a + 0.35 * (b - a)) & (x < b - 0.05 * (b - a)) for a, b in parts]
    mean = lambda v: [float(v[m].mean()) for m in middle]
    return dict(primary=mean(vp), rectified=mean(vr), amps=mean(ip), coil=[float(il.min()), float(il.max())])


MOS = """.model mos VDMOS(Vto=3.5 Kp=30 Rd=30m Rs=5m Rg=1 Cgs=2.5n Cgdmax=1.2n Cgdmin=20p A=0.4 Cjo=600p M=0.5 Is=1e-9 Rb=20m)"""


def leg(rg, dead, amps=8):
    """Upper switch opens at 1 us, the lower one closes `dead` later."""
    t0 = 1e-6
    deck = f"""* one leg
Vb s 0 400
Lstray s bus 20n
M1 bus g1 a mos
M2 a g2 0 mos
IL a 0 {amps}
Rg1 d1 g1 {rg}
Rg2 d2 g2 5
V1 d1 a PWL(0 12 {t0} 12 {t0 + 5e-9} 0)
V2 d2 0 PWL(0 0 {t0 + dead} 0 {t0 + dead + 5e-9} 12)
{MOS}
.options reltol=1e-3 method=gear
.tran 0.5n 1.7u 0.9u 0.5n
.control
run
linearize i(Lstray) v(g1) v(g2) v(a)
let vgs1 = v(g1)-v(a)
wrdata out.txt i(Lstray) vgs1 v(g2) v(a)
quit
.endc
.end
"""
    t, i, vg1, vg2, _ = spice(deck, 4)
    after = t > t0
    # Both channels conduct while both gates are above threshold.
    shut = float(t[after & (vg1 > 3.5)].max() - t0)
    opens = float(t[after & (vg2 > 3.5)].min() - t0 - dead)
    return dict(rg=rg, dead=dead, amps=amps, shut=shut, opens=opens, bus_amps=float(i[after].max()))


def mosfets(rg, dead, f, ratio=8, bus=400):
    """The same bridge with four MOSFETs, each opening through `rg` and closing through 5 ohm."""
    T = 1 / f
    lp = 1e-3
    ls = lp / ratio**2
    on = T / 2 - dead
    guess = bus / ratio * 0.97
    gate = lambda n, d, s, t0: f"""Von{n} d{n} {s} PULSE(0 12 {t0} 5n 5n {on} {T})
Rg{n} d{n} g{n} {rg}
Rf{n} d{n} e{n} 5
Df{n} e{n} g{n} fast"""
    deck = f"""* full bridge with MOSFETs
Vb s 0 {bus}
Lstray s bus 20n
M1 bus g1 a mos
M2 a g2 0 mos
M3 bus g3 b mos
M4 b g4 0 mos
{gate(1, 'bus', 'a', 0)}
{gate(4, 'b', '0', 0)}
{gate(3, 'bus', 'b', T / 2)}
{gate(2, 'a', '0', T / 2)}
Lp a m {lp}
Lk m b 0.2u
Ls1 x ct {ls}
Ls2 ct y {ls}
K1 Lp Ls1 1
K2 Lp Ls2 1
K3 Ls1 Ls2 1
D5 x r rect
D6 y r rect
Rs1 x ct 200
Rs2 y ct 200
Lo r out 10u IC=62
Co out ct 200u IC={guess}
Rl out ct 0.768
Rref ct 0 1meg
.model rect D(Is=1e-6 N=1.3 Rs=2m)
.model fast D(Is=1e-9 N=1 Rs=0.1)
{MOS}
.options reltol=2e-3 method=gear
.tran 2n 0.9m 0.8m 2n UIC
.control
run
linearize v(out) v(ct) v(a) v(b) v(g1) v(g2) v(g3) v(g4) i(Lstray)
let vo = v(out)-v(ct)
let vp = v(a)-v(b)
let g1 = v(g1)-v(a)
wrdata out.txt vo vp g1 v(g2) i(Lstray)
quit
.endc
.end
"""
    t, vo, vp, g1, g2, i = spice(deck, 5)
    # How long each push really lasts, by the time the transformer sees more than half the bus.
    push = float((np.abs(vp) > bus / 2).mean() * T / 2)
    return dict(rg=rg, dead=dead, f=f, ratio=ratio, bus=bus, volts=float(vo.mean()), push=push, bus_amps=float(i.max()))


if __name__ == "__main__":
    ns = 1e-9
    legs = []
    for rg in (5, 10, 15, 22):
        far = leg(rg, 500 * ns)
        need = far["shut"] - far["opens"]
        print(f"Rg {rg}: shut {far['shut'] / ns:.0f} ns, opens after {far['opens'] / ns:.0f} ns, needs {need / ns:.0f} ns, bus {far['bus_amps']:.0f} A")
        for dead in [0] + [need + extra * ns for extra in (-60, -30, 30, 60, 150) if need + extra * ns > 0]:
            one = leg(rg, dead)
            legs.append(dict(rg=rg, dead=dead, closing=need, bus_amps=one["bus_amps"]))
            print(f"   dead {dead / ns:.0f} ns: bus {one['bus_amps']:.0f} A")
    print("Rg 15, shut after", {a: round(leg(15, 500 * ns, a)["shut"] / ns) for a in (1, 3, 8, 16)}, "ns by load current")
    real = []
    for rg in (15, 22):
        far = leg(rg, 500 * ns)
        need = far["shut"] - far["opens"]
        for dead, f in [(200, 200), (300, 200), (300, 400)]:
            real.append(dict(mosfets(rg, dead * ns, f * 1e3), slow=need))
            print({k: v if v < 1e-3 else round(v, 2) for k, v in real[-1].items()})
    out = dict(
        bridge=[bridge(n, d * ns, f * 1e3, *bus) for n, d, f, *bus in [
            (8, 100, 200), (8, 300, 200), (8, 600, 200), (8, 150, 200), (7.5, 100, 200), (10, 100, 200),
            (8, 100, 400), (7.5, 60, 400), (6.5, 170, 400), (7, 60, 500), (6.5, 60, 400, 360), (8.25, 60, 300, 430), (8, 150, 100),
        ]],
        legs=legs,
        mosfets=real,
        netlist=NETLIST,
    )
    Path(HERE, "reference.json").write_text(json.dumps(out) + "\n")
    for b in out["bridge"]:
        print(b, "model", round(b["bus"] / b["ratio"] * (1 - 2 * b["dead"] * b["f"]) - 1, 2))
