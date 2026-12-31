"""Reference for levels 16 and 17. Run: python3 sim/magnetics/run.py (needs ngspice, numpy).

Current: ngspice switches a voltage across a coil whose current follows from its flux, period after
period, until it has settled. Loss: worked out here by other methods than the game uses: the
improved Steinmetz equation on the real triangle wave, with the pause after it where the coil runs empty, and the exact Bessel solution for a round
strand, summed over the field of the winding.
"""
import json, math, os, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np

trapezoid = getattr(np, "trapezoid", None) or np.trapz  # renamed in numpy 2



def jv(order, x):
    """Bessel function of the first kind, by its series. Exact enough while |x| is below about 10."""
    return sum((-1) ** k * (x / 2) ** (2 * k + order) / (math.factorial(k) * math.factorial(k + order)) for k in range(30))


MU0 = 4e-7 * math.pi
MUR, KNEE = 2200, 0.013
knee = lambda t: 0.419 + 1.33e-3 * (100 - t)

SMALL = dict(area=20e-6, path=40e-3)
TALL = dict(area=196e-6, path=88e-3, volume=17.3e-6, depth=6.5e-3, height=22e-3, turn=75.5e-3)
LOW = dict(area=196e-6, path=77e-3, volume=15.1e-6, depth=6.5e-3, height=16.5e-3, turn=75.5e-3)


def gap_ohm(core, gap):
    return gap * core["area"] / (MU0 * (math.sqrt(core["area"]) + gap) ** 2)


def spice(core, turns, gap, up, down, duty, period, amps, celsius):
    """Lowest and highest current and flux density of the last period."""
    small = turns**2 * core["area"] / (core["path"] / (MU0 * MUR) + gap_ohm(core, gap))
    ohms = small / (60 * period)
    b0 = knee(celsius)
    n = 500
    net = f"""* coil with a core that saturates
Vsw a 0 PULSE({up + amps * ohms} {-down + amps * ohms} {duty * period} 1n 1n {(1 - duty) * period - 1e-9} {period})
Rs a c {ohms}
* one volt on b is one tesla
Cb b 0 {turns * core['area']} ic=0
Bb 0 b I=V(c)
Rb b 0 1e12
Bx x 0 V=(abs(V(b))-{b0})/{KNEE}
Bh h 0 V=sgn(V(b))*(abs(V(b))/{MUR}+{(1 - 1 / MUR) * KNEE}*(V(x)>30 ? V(x) : ln(1+exp(min(V(x),30)))))/{MU0}
Bi c 0 I=(V(h)*{core['path']}+V(b)*{gap_ohm(core, gap)})/{turns}
Rc c 0 1e7
.options reltol=1e-5 abstol=1e-9 vntol=1e-7 method=gear
.tran {period / 200} {n * period} {(n - 2) * period} {period / 200} uic
.control
run
wrdata out.txt i(Vsw) v(b)
.endc
.end
"""
    with tempfile.TemporaryDirectory() as d:
        open(f"{d}/n.cir", "w").write(net)
        r = subprocess.run(["ngspice", "-b", "n.cir"], cwd=d, capture_output=True, text=True)
        assert os.path.exists(f"{d}/out.txt"), r.stdout[-2000:] + r.stderr[-2000:]
        t, i, _, b = np.loadtxt(f"{d}/out.txt").T
    i = -i
    mean = trapezoid(i, t) / (t[-1] - t[0])
    return dict(low=round(i.min(), 5), peak=round(i.max(), 5), flux=round(b.max(), 5), mean=round(float(mean), 5))


# Level 16: 12 V to 5 V at 100 kHz
jobs = ThreadPoolExecutor(8)
winch = []
for gap in (0, 0.2e-3, 0.4e-3, 0.6e-3, 1e-3):
    for turns in (4, 7, 10, 12, 16, 20, 25, 30, 40):
        for amps in (0.2, 0.3, 0.35) if gap == 0 else (4, 5):
            winch.append((dict(turns=turns, gap=gap, amps=amps), jobs.submit(spice, SMALL, turns, gap, 7, 5, 5 / 12, 10e-6, amps, 100)))

# Level 17: one point of the mains half-wave at a time
boost = []
for name, core in (("TALL", TALL), ("LOW", LOW)):
    for turns, gap in ((18, 1.5e-3), (24, 1e-3), (24, 2e-3), (27, 2.8e-3), (28, 1.5e-3), (28, 2.5e-3), (36, 2e-3)):
        for vac in (176, 220):
            for share in (0.3, 0.6, 1):
                for celsius in (45, 100):
                    v = math.sqrt(2) * vac * share
                    amps = math.sqrt(2) * 1500 / (0.97 * vac) * share
                    case = dict(core=name, turns=turns, gap=gap, vac=vac, share=share, celsius=celsius, amps=amps)
                    boost.append((case, jobs.submit(spice, core, turns, gap, v, 400 - v, 1 - v / 400, 10e-6, amps, celsius)))
winch, boost = ([dict(**case, **job.result()) for case, job in runs] for runs in (winch, boost))

# —— Loss ——
K, ALPHA, BETA = 375e3, 1.5, 2.6
k_sine = K / (100e3**ALPHA * 0.2**BETA)
theta = np.linspace(0, 2 * np.pi, 20001)
k_i = k_sine / ((2 * np.pi) ** (ALPHA - 1) * trapezoid(np.abs(np.cos(theta)) ** ALPHA * 2 ** (BETA - ALPHA), theta))


def igse(swing, duty, f):
    """Improved Steinmetz for a triangle wave, W/m³."""
    on, off = duty / f, (1 - duty) / f
    return f * k_i * swing ** (BETA - ALPHA) * (on * (swing / on) ** ALPHA + off * (swing / off) ** ALPHA)


def rho(t):
    return 1.72e-8 * (1 + 0.00393 * (t - 20))


def strand_factor(core, turns, wire, f, celsius):
    """Resistance at f over resistance at DC, from the exact field inside one round strand."""
    d = 0.1e-3
    n = 0.5 * wire**2 / d**2
    k = (1 - 1j) / math.sqrt(rho(celsius) / (math.pi * f * MU0))
    x = k * d / 2
    skin = (x * jv(0, x) / (2 * jv(1, x))).real
    # Loss per length of a round wire in a field of amplitude 1 A/m across it.
    near = -2 * math.pi * rho(celsius) * (x * jv(1, x) / jv(0, x)).real
    amps = 1.0
    h2 = np.mean((np.linspace(0, 1, 2001) * turns * amps / core["height"]) ** 2)
    dc = rho(celsius) / (math.pi * d**2 / 4) * (amps / n) ** 2 / 2
    return float((dc * abs(skin) + abs(near) * h2) / dc)


losses = []
for name, core in (("TALL", TALL), ("LOW", LOW)):
    for turns, gap, wire in ((18, 1.5e-3, 2.0e-3), (24, 2e-3, 1.2e-3), (24, 2e-3, 2.0e-3), (27, 2.8e-3, 2.0e-3), (28, 2.5e-3, 1.7e-3), (12, 2.5e-3, 2.0e-3)):
        for vac in (176, 220):
            for celsius in (60, 100):
                crest = math.sqrt(2) * 1500 / (0.97 * vac)
                iron = ripple = 0
                angles = (np.arange(60) + 0.5) / 60 * math.pi / 2
                small = turns**2 * core["area"] / (core["path"] / (MU0 * MUR) + gap_ohm(core, gap))
                for a in angles:
                    v = math.sqrt(2) * vac * math.sin(a)
                    duty = 1 - v / 400
                    mean = crest * math.sin(a)
                    height = v * duty / 100e3 / small
                    # Above twice the average it would go below zero. The diode stops that: the triangle
                    # shrinks until its average, over the whole period, is the wanted one.
                    k = min(1, math.sqrt(2 * mean / height))
                    swing = k * v * duty / 100e3 / (turns * core["area"])
                    iron += k * igse(swing, duty, 100e3 / k) * core["volume"] / 60
                    ripple += ((mean**2 + height**2 / 12) if k == 1 else k * (k * height) ** 2 / 3) / 60 - mean**2 / 60
                ohms = rho(celsius) * turns * core["turn"] / (0.5 * math.pi * wire**2 / 4)
                factor = strand_factor(core, turns, wire, 100e3, celsius)
                losses.append(dict(core=name, turns=turns, gap=gap, wire=wire, vac=vac, celsius=celsius, iron=round(float(iron), 4),
                                   copper=round(float((crest**2 / 2 + ripple * factor) * ohms), 4), factor=round(factor, 4)))

here = os.path.dirname(__file__)
json.dump(dict(winch=winch, boost=boost, losses=losses), open(f"{here}/reference.json", "w"), separators=(",", ":"))
print(len(winch), len(boost), len(losses))
