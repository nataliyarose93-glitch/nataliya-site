# Reference simulations

Each folder has `run.py` (builds the netlist, runs ngspice, writes `reference.json`) and a test that compares the game's `physics.ts` with it. Needs ngspice and numpy; `npm test` needs only the saved JSON. All part values are generic.

## how-smps-works

Synchronous buck, 22 µH, 22 µF, 5 Ω lamp, 8 to 18 V in, two made-up logic-level MOSFETs.

| Quantity | Largest error against ngspice |
|---|---|
| Output voltage, 40 kHz to 1.8 MHz | 1.2 % |
| Output voltage at 3 MHz (dead time starts to count) | 2.5 % |
| Ripple voltage | 4 % |
| Heat in the switches, 5 V output only | 14 % |

What the game leaves out:

- Losses in the inductor, capacitor, gate driver and controller. A real converter this size loses more than its switches alone, and still far less than the linear supply.
- A real filament's resistance rises as it heats. The lamp is a fixed 5 Ω.
- Capacitor ESR, which usually dominates ripple when the output capacitor is electrolytic.
- Temperatures assume 8 °C/W for the heat sink and 200 °C/W for the small converter chip, and settle in seconds instead of minutes.
- The waveforms are slowed down and do not show the real switching rate.

## capacitor

A capacitor feeding a constant-current load through gaps in its supply, charged through a resistor.

| Quantity | Largest error against ngspice |
|---|---|
| Voltage along a ride over one gap | 0.03 V |
| Lowest and highest voltage on the stripes | 0.02 V |

What the game leaves out:

- A real computer behind a regulator draws more current as the voltage falls. Here the current is constant.
- Capacitor ESR and leakage, and the loss of capacitance with voltage in ceramic parts.
- The drawn can grows with the cube root of the capacitance. That holds for one type at one voltage.
- Everything runs in slow motion: the whole first ride lasts 0.24 s in reality.

## inductor

12 V, a switch, a coil with 4 Ω, and one diode in any of six positions.

| Quantity | Largest error against ngspice |
|---|---|
| Coil current while the switch opens and closes | 0.06 A of 3 A |
| What happens with the diode in each position, and with none | all seven the same |

What the game leaves out:

- Saturation. The inductance stays the same at any current.
- The breakdown of the switch. ngspice has none either, so the voltage spike is only shown as "several hundred volts", without a number to rely on.
- Slow motion: 1 s in the game is 50 µs in the flying rounds and 140 µs in the last one.

## mosfet-pwm

The converter of `how-smps-works` with a 5 V output, 3.3 to 33 µH and 8 to 16 V in. The first round uses the 22 µH runs of `how-smps-works`.

| Quantity | Largest error against ngspice |
|---|---|
| Output voltage | 3 % |
| Ripple voltage above 1 mV | 5 % |
| Heat in the switches, ripple current below 1.5 A | 24 %, mostly too high |

What the game leaves out:

- Loss in the coil itself, which grows with ripple current and frequency.
- Coil weight is a rule of thumb: for the same current it grows with the inductance, 0.4 g per µH. The number is made up.
- Temperatures assume 200 °C/W for the chip, and settle in under a second.

## transformer-design

The LLC transformer of level 9 on a core about the size of an ETD49: 8:1, 100 kHz, 3 kW, litz primary, 0.3 mm foil secondary, copper at 100 °C. Core loss, saturation, gap and inductance come from `src/games/magnetics/physics.ts`; this folder checks the winding. Its `run.py` also needs scipy.

| Quantity | Largest error, arrangements with up to 4 + 4 layers |
|---|---|
| Foil loss against ngspice, one dimension | 0.5 % |
| Leakage inductance against ngspice, one dimension | 2 % |
| Foil loss against a field solver in two dimensions | 16 %, mostly too high |
| Leakage inductance against the same solver | 17 %, too high |
| Primary current against the converter in ngspice | 7 %, too low |

What the game leaves out:

- The bare margins at both ends let the field spread, so real leakage is lower than the game says. The game's target bands are narrower than this error: they make a puzzle, not a tolerance. A real design measures the leakage and corrects it.
- Heat from the fringing field at the gap, in the leads and in the turns' ends. The magnetising current heats the primary as an even current. It is not in the field, which costs about 0.5 W in one dimension. Near the gap it is much worse: for the arrangements that meet the heat and leakage of a task, `fringe` in `run.py` adds 6 to 21 W with a primary layer next to the centre leg and 21 to 38 W with a foil there, up to more than the whole loss the game shows. It is a flat estimate, for the size of the problem only. The inspection therefore turns down a foil next to the gap. The watts on screen still leave out the rest, and it can change which of the remaining arrangements is coolest, so the winning order is not a recommendation.
- Harmonics, winding temperature and its feedback on resistance, and cooling: a hot spot inside the winding can matter more than total watts. In still air a core this size rises about 8 to 11 °C per watt, so every winning design needs a fan or a heat sink. The page says so.
- Capacitance between the windings, which grows with every place they meet and carries common-mode noise. The page says so.
- The insulation rule is one number, 0.4 mm, for this example only. It is also the least thickness IEC 62368-1 allows for a single layer of reinforced insulation, so the page says that thickness is only one part. Several thin layers and frequencies above 30 kHz have other rules. The game accepts a design from 0.5 mm, so that nobody wins on the bare minimum; the extra 0.1 mm is a game value. The 8.5 mm for the winding is what the window leaves after the former and some slack. The margins stand for creepage and cannot be changed. Insulation to the core, leads, layer counts and the withstand test are named on the page and not modelled. Every task fails on thin insulation before anything else is looked at, and a test covers all arrangements.
