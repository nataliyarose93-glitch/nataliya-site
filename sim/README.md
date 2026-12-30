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

## buck

12 V, a switch, a 220 µH coil and a diode on three spots around one node, 24 Ω load, 100 kHz. All six arrangements, with the diode both ways round.

| Quantity | Largest error against ngspice |
|---|---|
| What each arrangement does, and which way the current runs in it | all the same |
| Output voltage | 0.11 V in a buck, 0.7 % in a boost, 0.9 % when it goes negative |
| Average coil current | 0.06 A |
| Connections in the drawing | the same as the netlist, tested |

What the game leaves out:

- Breakdown of the switch. The game says only that the voltage jumps very high, without a number.
- The capacitor breaks above its 50 V rating at once. A real one may last a while, or not.
- Low load, where the coil current stops for part of the cycle and the output of a boost climbs. The load here is large enough that it never does.
- Loss in the switch grows with switching speed; only its resistance is counted. A real boost above about 80 % on-time falls short of these numbers.
- Slow motion: the output takes some tenths of a second to settle, a real one a few milliseconds.

## pfc

A bridge and a boost converter from 220 V, 50 Hz mains to a 400 V bus. The game draws no circuit.

| Quantity | Largest error against ngspice |
|---|---|
| Power and current, one on-time per eighth of a half cycle | 2 % |
| Power factor | 0.001 |
| Bus voltage under a changing load, half cycle by half cycle | 3.5 V of 400 V |

The bus runs lower in ngspice because about 2 % of the power is lost there. The show in the game has no losses.

What the game leaves out:

- Losses in the show, so 3 kW in is 3 kW out there. The first round counts 95 % efficiency, like the worked example below the game: its current is what the mains really gives, and 3 kW at the output takes about 14.5 A.
- The first round uses a 12.5 µH coil that runs empty in every cycle, so that each slice depends on its own column only. At 3 kW a real converter mostly keeps the current flowing and lets a control loop shape it, as the second and third rounds do.
- Switching ripple. The current shown is the average that an input filter leaves.
- The voltage loop of a real converter, which does what the player does with the slider. The current changes only at a zero crossing, so that its shape stays intact.
- Inrush, and what happens below the mains peak (about 311 V): the diodes would then conduct straight into the bus. The show stops at 350 V, before that.
- A 16 A breaker trips in half a second to three seconds above its rating. A real one may carry 18 A for more than an hour, and may take up to an hour at 23 A.
- Slow motion: one half cycle is 10 ms and lasts 0.9 s in the game, so a song of six beats is 60 ms.

## flyback

A flyback from a 320 to 420 V bus: 60 primary turns, 6 mH, 65 kHz, 1.5 % leakage, a clamp of 15 kΩ, a diode at the output, and 2 to 15 secondary turns. The first round is compared press by press, the later ones once the converter has settled.

| Quantity | Largest error against ngspice |
|---|---|
| Output voltage and core current, pumped by hand | 0.35 V and 0.03 A |
| Output voltage, settled | 7.4 %, mostly below 5 % |
| Peak current | 5.4 % |
| Voltage on the switch | 1.2 % |

What the game leaves out:

- Saturation. The inductance stays the same up to 0.65 A, and the game calls anything above that a failure. A real core's current runs away gradually.
- Losses in the windings, the core and the switch.
- The switch is rated 800 V, and the game treats 80 % of that, 640 V, as a hard line. A real switch does not fail exactly there.
- Nothing regulates the output except the player.
- Slow motion: 1 s in the first round is 7.4 µs. In the later rounds only the picture is slowed down.

## bridge

A full bridge on 400 V with a centre-tapped transformer, two diodes and an output filter, with ratios from 6:1 to 16:1, dead times from 50 to 300 ns, at 100 to 400 kHz. A second netlist is one leg with two MOSFETs carrying 8 A, with different gate resistors and dead times.

| Quantity | Largest error against ngspice |
|---|---|
| Output voltage | 0.4 V |
| Whether both switches of a leg conduct at once | every case the same |

With no dead time, the current from the bus reaches 233 to 661 A in ngspice. The game shows a failure and gives no number.

What the game leaves out:

- How long a switch needs to shut depends on the load: 72 ns at 1 A, about 140 ns from 3 to 16 A. In the game the times are made up, differ from switch to switch, and in round 2 drift much more than real ones would.
- Round 3 asks for 20 ns above the slowest gate before it accepts a design. That is a game value, not a rule for a real bridge.
- Leakage inductance, which takes away more of each push, and ringing at the diodes.
- Drift of the core to one side when the two pushes are not equal. The page names it as a common mistake, the game does not show it.
- Resonance that could charge the switches during the dead time, so that they close without loss. Level 9 is about that.
- Water, wheels and belt are a picture. Water in the locks does not follow the voltage of the leg exactly, and the pushes in round 1 are much shorter than real ones compared with the dead time.

## llc

Full-bridge LLC, 25 µH / 100 nF / 125 µH, 8:1, 48 V, 3 kW. The bus runs from 268 to 420 V and the resonant capacitor from 33 to 330 nF in the game; the comparison covers 47 to 220 nF.

| Quantity | Largest error against ngspice |
|---|---|
| Output voltage, 268 to 420 V in, 10 to 130 % load, 46 to 160 kHz | 2 % |
| Tank current, rms | 3.5 % |
| Time for the switch voltage to reach zero in one dead time | 40 ns |

What the model leaves out: all losses, switch capacitance that changes with voltage, magnetising inductance that changes with temperature, burst mode at light load, and what happens between two operating points. The game slides from one to the next. Its drawing squeezes everything above 54 V so that the summit stays in sight.

## spec

Mains current of a 3 kW supply that lowers its output below a chosen mains voltage, 178 to 230 V, at 93 to 97 % efficiency. In ngspice the converter follows the shape of the mains with 12 % third harmonic and a 4.7 µF input capacitor, and a slow loop finds the current for the wanted output, so the power factor is a result (0.993) and not an input.

| Quantity | Largest error against ngspice |
|---|---|
| Output power | 0.5 % |
| Mains current | 0.4 % |

What the game leaves out:

- Efficiency depends on mains voltage and load. Here it is one number, as in a specification at 220 V and full load. A real supply loses a little more at low mains voltage, so its current is a little higher too.
- Prices, purses and the heat a cabinet can carry away are game values. Only the shape is real: every further half percent costs more than the one before.
- A plug above 16 A overheats in about a second. A real one takes minutes to hours, and the breaker may not trip at all.
- The evening is made up and lasts 7.5 s. A design has to give full power down to 3 V below the lowest rush-hour reading; the 3 V are a game value. A normal 220 V supply in China may fall to 198 V, where every winning design gives less than 3 kW. The page says so.
- The power falls in proportion to the voltage below the limit, which keeps the current constant. Real supplies may use steps.

## safety-spacing

Shortest paths between copper areas on a flat board. `run.py` lets a wave spread from the mains copper over a 0.05 mm grid (fast marching) and times its arrival; it needs only Python, no ngspice, and takes about 10 s on eight cores and a minute on one. The game traces corners instead. 28 random boards with a bump, a track, loose metal or a slot.

| Quantity | Largest error against the solver |
|---|---|
| Shortest way through the air | 0.05 mm |
| Shortest way along the surface, round a slot | 0.27 mm of 10.5 mm; the solver is always the longer one, and halving its grid halves the gap |

What the game leaves out:

- Every distance is a game value: 5 mm through air, 8 mm along the surface, 6.5 mm through air at 4000 m, 1 mm for a slot that counts, 0.5 mm to spare. Real ones come from the safety standard and depend on voltage, frequency, overvoltage category, pollution degree, material and altitude. Some of the game's numbers match single lines of IEC 62368-1 (8 mm at 400 V, 1 mm slot at pollution degree 2, a factor of about 1.3 at 4000 m), so the page says "in this example" wherever it shows one.
- The board has one side. Inner layers, the other side, vias, component bodies and the inside of an optocoupler all have distances of their own.
- A spark or a leak in the game reaches the other side at once. A real board may work for years on too little distance before it breaks down.
- The 0.5 mm that a slot keeps from copper is a game value too; the board maker gives the real one.

## magnetics

Shared by `magnetics-basics` (a 5 V winch, 100 kHz) and `inductor-design` (one 1.5 kW half of a 3 kW PFC, 400 V bus, 100 kHz). `src/games/magnetics/physics.ts` holds the core model, winding resistance, losses and warming. The B-H curve is a straight line with a soft knee; ngspice runs the same curve as a behavioural inductor, and `run.py` works out the losses again from first principles.

| Quantity | Largest difference |
|---|---|
| Peak current, saturated or not | 1.3 % |
| Copper loss | 0.35 % |
| Core loss, against the improved Steinmetz equation | 6.3 %, always too high |

What the games leave out:

- The gap uses one simple fringing formula, good to roughly 10 %. The stray field beside the gap also heats nearby wire in a real part: at this size the closest turns lose an estimated 2 to 3.5 times the average. The page says so; the game does not count it.
- The knee stands for a generic power ferrite: half the inductance is gone near 0.4 T at 100 °C, later when cold. Real curves differ by material.
- Core loss comes from curves without direct current. With it, a real ferrite loses more.
- Temperature is one number for the whole part, from a rule of thumb for its volume, and settles in seconds instead of many minutes.
- The limits of 0.6 A, 6 A and 20 A and the core sizes are made up, and so is the rule that the core stays at or below 85 % of full. The 100 °C is the average winding limit for the lowest insulation class.
- The wire of `inductor-design` is a bundle of 0.1 mm strands. A solid wire of the same width would run far hotter.
- `magnetics-basics` leaves out winding resistance and loss, and draws its gap wider than it is.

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
