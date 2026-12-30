#!/usr/bin/env python3
"""Mains current of a 3 kW supply that lowers its output below a chosen mains voltage. Writes reference.json.

The converter is a current source that follows the shape of the mains, as a PFC does, with some third
harmonic and an input capacitor, so that the power factor comes out near 0.99 instead of being put in.
Its size is set by a loop that watches the output power. Needs ngspice.
"""
import json
import pathlib
import re
import subprocess
import tempfile

NETLIST = """mains current with derating
.param pi=3.14159265358979
.param pk={volts}*sqrt(2)
V1 src 0 SIN(0 {{pk}} 50)
Rline src in 0.05
Cx in 0 4.7u
* rms of the mains, from a square and a slow filter
Bsq sq 0 V=v(in)*v(in)
Rsq sq ms 10k
Csq ms 0 10u IC={{pk*pk/2}}
* output power that the specification allows at this voltage
Bwant want 0 V=3000*min(1, sqrt(max(v(ms),1))/{knee})
* conductance: a slow loop makes the output, input power times efficiency, meet it
Bout out 0 V=v(in)*i(Vconv)*{eff}/1000
Rout out avg 10k
Cout avg 0 10u IC=3
Berr 0 g I=(v(want)/1000-v(avg))*2e-6
Cg g 0 10u IC=0.065
Vconv in c 0
Bconv c 0 I=v(g)*(v(in)+0.12*{{pk}}*sin(3*2*pi*50*time))
.options method=gear reltol=1e-4
.tran 50u 6 5.8 50u uic
.control
run
meas tran irms RMS i(V1) from=5.8 to=6
meas tran vrms RMS v(in) from=5.8 to=6
let p = -v(src)*i(V1)
meas tran pin AVG p from=5.8 to=6
let q = v(in)*i(Vconv)*{eff}
meas tran pout AVG q from=5.8 to=6
quit
.endc
.end
"""


def measure(volts, knee, efficiency):
    with tempfile.TemporaryDirectory() as folder:
        deck = pathlib.Path(folder, "deck.cir")
        deck.write_text(NETLIST.format(volts=volts, knee=knee, eff=efficiency / 100))
        out = subprocess.run(["ngspice", "-b", str(deck)], capture_output=True, text=True, timeout=300).stdout
    get = lambda name: float(re.search(rf"^{name}\s*=\s*(\S+)", out, re.M).group(1))
    amps, power = get("irms"), get("pin")
    return {
        "volts": volts, "knee": knee, "efficiency": efficiency,
        "amps": round(amps, 3), "watts": round(get("pout"), 1), "powerFactor": round(power / (volts * amps), 4),
    }


def main():
    rows = [measure(v, knee, eff) for eff, knee in ((93, 210), (95, 180), (95, 206), (96, 204), (97, 202)) for v in (178, 186, 195, 204, 212, 220, 230)]
    for r in rows:
        print(r)
    pathlib.Path(__file__).with_name("reference.json").write_text(json.dumps(rows, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
