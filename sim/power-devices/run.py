"""ngspice reference for the power device lesson game: `python3 sim/power-devices/run.py`.

One period of a boost stage that is switched hard, checked pin by pin:
  Vin in 0          the input, held at one voltage
  L1  in sw         the coil
  M1  sw g 0        the switch: drain at the coil, source at the bottom wire
  F1  sw 0          its output charge, as a curve of its voltage
  D1  sw k          silicon carbide diode, anode at the coil: no reverse recovery, only its own capacitance
  Lp, Rp k out      wiring between switch, diode and capacitor, and what damps its ringing
  Co  out 0         bus capacitor
  Rl  out 0         what the bus feeds
  Vg  u 0           driver, through Rg to the gate
Heat of the switch is its voltage times the current into its drain, over one whole period. The charge on the
drain is the same at both ends of the period, so what is counted while it charges is taken back when it empties.

All values are generic, typical of public data sheets. `NETLIST` is the same list for the drawing.
"""
import json
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
COIL = 390e-6

# ohm: resistance of a hot chip that the values belong to; everything else scales with the size of the chip.
SI = dict(q1=370e-9, v1=15, c=75e-12, gs=3e-9, gd=(0.6e-9, 6e-12), wake=3.5, kp=40, on=12, off=0, rg=15)
DEVICES = {
    "si600": dict(SI, ohm=0.136 * (600 / 650) ** 2.2),
    "si650": dict(SI, ohm=0.136),
    "si800": dict(SI, ohm=0.136 * (800 / 650) ** 2.2),
    "sic650": dict(ohm=0.075, q1=40e-9, v1=40, c=95e-12, gs=1.3e-9, gd=(0.2e-9, 5e-12), wake=3, kp=12, on=15, off=-3, rg=15),
    "gan650": dict(ohm=0.1, q1=20e-9, v1=50, c=90e-12, gs=0.25e-9, gd=(0.05e-9, 2e-12), wake=1.4, kp=30, on=6, off=0, rg=15),
    "sic1200": dict(ohm=0.12, q1=45e-9, v1=60, c=65e-12, gs=1.5e-9, gd=(0.2e-9, 5e-12), wake=3, kp=12, on=15, off=-3, rg=15),
}

# Part, then the nodes at its two pins, current entering at the first (except the input, which gives it out there).
# `sim/power-devices/board.test.ts` compares the drawing with this.
NETLIST = [
    ["input", "in", "0"], ["coil", "in", "sw"], ["switch", "sw", "0"], ["diode", "sw", "out"],
    ["capacitor", "out", "0"], ["load", "out", "0"],
]


def check_netlist(deck):
    """NETLIST is what the deck says. The wiring inductance between diode and capacitor is not drawn."""
    names = dict(input="Vin", coil="L1", switch="M1", diode="D1", capacitor="Co", load="Rl")
    lines = {l.split()[0]: l.split()[1:] for l in deck.splitlines() if len(l.split()) > 2}
    assert lines["Lp"][:2] == ["k", "r"] and lines["Rp"][:2] == ["r", "out"]
    for part, *nets in NETLIST:
        pins = lines[names[part]]
        found = [pins[0], pins[2] if part == "switch" else pins[1]]
        assert ["out" if n == "k" else n for n in found] == nets, (part, found)


def period(name, ohm, bus, source, watts, f, wave=False):
    d = DEVICES[name]
    n = d["ohm"] / ohm
    duty = 1 - source / bus
    mean = watts / source
    ripple = source * duty / f / COIL
    lead = 0.4e-6
    # The gate waits, and it waits longer at turn-off. The on-time counts from the driver.
    close, open_ = lead, lead + duty / f
    end = open_ + 1.2e-6
    edge = 1e-9
    # Everything starts with the switch open and the bus across it.
    held = (d["q1"] * np.tanh(bus / d["v1"]) + d["c"] * bus) * n * 1e9
    deck = f"""* boost stage, switched hard
Vin in 0 {source}
L1 in sw {COIL} IC={mean - ripple / 2 + lead * (bus - source) / COIL}
M1 sw g 0 mos
Bq q 0 V={d['q1'] * n * 1e9}*tanh(v(sw)/{d['v1']}) + {d['c'] * n * 1e9}*v(sw)
Vq q qr 0
Cq qr 0 1n IC={held}
F1 sw 0 Vq 1
D1 sw k dsic
Lp k r 10n
Rp r out 1.5
Co out 0 1m IC={bus}
Rl out 0 {bus * bus / watts}
Rg u g {d['rg']}
Vg u 0 PWL(0 {d['off']} {close} {d['off']} {close + edge} {d['on']} {open_} {d['on']} {open_ + edge} {d['off']})
.model mos VDMOS(Vto={d['wake']} Kp={d['kp'] * n} Rd={ohm * 0.98} Rs=0 Rg=0.01 Cgs={d['gs'] * n} Cgdmax={d['gd'][0] * n} Cgdmin={d['gd'][1] * n} A=0.5 Cjo=1p M=0.5 Vj=0.8 Is=1e-20 N=1)
.model dsic D(Is=1e-14 N=1 Rs=0.06 Cjo=400p M=0.5 Vj=1 Eg=3 Tt=0)
.ic v(sw)={bus + 1} v(k)={bus} v(r)={bus} v(g)={d['off']} v(q)={held} v(qr)={held}
.options reltol=1e-3 abstol=1e-9 method=gear
.tran 0.2n {end} 0 0.2n UIC
.control
run
wrdata out.txt v(sw) i(L1) i(Lp)
quit
.endc
.end
"""
    check_netlist(deck)
    with tempfile.TemporaryDirectory() as tmp:
        Path(tmp, "deck.cir").write_text(deck)
        r = subprocess.run(["ngspice", "-b", "deck.cir"], cwd=tmp, capture_output=True, text=True, check=False)
        if not Path(tmp, "out.txt").exists():
            raise SystemExit(r.stdout[-2000:] + r.stderr[-2000:])
        m = np.loadtxt(Path(tmp, "out.txt"))
    t, v, i = m[:, 0], m[:, 1], m[:, 3] - m[:, 5]
    p = v * i
    heat = lambda a, b: float(np.trapezoid(p[(t >= a) & (t < b)], t[(t >= a) & (t < b)]) * f)
    # From the command until everything is calm again, less what the resistance would make in that time.
    calm = 0.7e-6
    ohmic = lambda amps: amps * amps * ohm * calm * f
    first, last = mean - ripple / 2, mean + ripple / 2
    down = (t >= close) & (v < 0.03 * bus)
    out = dict(device=name, ohm=ohm, bus=bus, source=source, watts=watts, f=f, total=heat(close - 0.1e-6, end),
               closing=heat(close - 0.1e-6, close + calm) - ohmic(first), opening=heat(open_, open_ + calm),
               on=heat(close + calm, open_) + ohmic(first), amps=[float(np.interp(close, t, m[:, 3])), float(np.interp(open_, t, m[:, 3]))],
               peak=float(v[t > open_].max()), rush=float(i[(t > close) & (t < close + calm)].max()))
    if wave:
        moved = t[(t > close) & (i > 0.05 * first)][0]
        rose = t[(t > open_) & (v > 0.03 * bus)][0]
        at = np.arange(0, 80e-9, 5e-9)
        out["closing_wave"] = dict(t=at.tolist(), v=np.interp(moved + at, t, v).round(1).tolist(), i=np.interp(moved + at, t, i).round(2).tolist())
        out["opening_wave"] = dict(t=at.tolist(), v=np.interp(rose + at, t, v).round(1).tolist(), i=np.interp(rose + at, t, i).round(2).tolist())
    return out


if __name__ == "__main__":
    base = (400, 200, 1500, 100e3)
    cases = [("si650", r, *base) for r in (0.03, 0.05, 0.08, 0.12, 0.2, 0.3, 0.4)]
    cases += [(k, 0.12 * DEVICES[k]["ohm"] / DEVICES["si650"]["ohm"], 440, 200, 1500, 100e3) for k in ("si600", "si650", "si800")]
    cases += [(k, r, 400, 200, 1500, f) for f in (180e3, 200e3) for k in ("si650", "sic650", "gan650", "sic1200") for r in (0.04, 0.08, 0.12, 0.2, 0.35)]
    cases += [("sic1200", r, bus, 540, 3000, 100e3) for bus in (830, 880) for r in (0.05, 0.08, 0.12, 0.2, 0.35)]
    waves = {("si650", 0.12, 400, 100e3), ("sic650", 0.08, 400, 200e3), ("gan650", 0.12, 400, 200e3), ("sic1200", 0.12, 880, 100e3)}
    with ThreadPoolExecutor(8) as pool:
        runs = list(pool.map(lambda c: period(*c, wave=(c[0], c[1], c[2], c[5]) in waves), cases))
    (HERE / "reference.json").write_text(json.dumps(dict(runs=runs, netlist=NETLIST)) + "\n")
    for o in runs:
        print(o["device"], f"{o['ohm'] * 1e3:.0f} mOhm, {o['bus']} V, {o['f'] / 1e3:.0f} kHz: {o['total']:.2f} W = on {o['on']:.2f} + closing {o['closing']:.2f} + opening {o['opening']:.2f}, peak {o['peak']:.0f} V, rush {o['rush']:.1f} A")
