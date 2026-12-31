# Reference simulations

Each folder has `run.py` (builds the netlist, runs ngspice, writes `reference.json`) and a test that compares the game's `physics.ts` with it. Needs ngspice and numpy; `npm test` needs only the saved JSON. All part values are generic.

`power` has no simulation. It checks the home page's figures and the limits in `src/data/power.ts`, and that 3 kW agrees with the levels.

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

The converter of `how-smps-works` with a 5 V output. `points` has 3.3 to 33 µH and 8 to 16 V in. `game` has what a player can set: 8 to 24 µH, 150 kHz to 1 MHz, 12 V in.

| Quantity | Largest error against ngspice |
|---|---|
| Output voltage | 3 % |
| Ripple voltage above 1 mV | 5 % |
| Heat in the switches, ripple current below 1.5 A | 24 %, mostly too high |
| Ripple current in the game | 1 % |
| Chip temperature in the game | 2.1 °C too high |

The lamp's current swings by less than 0.02 A, while the coil's swings by up to 2.4 A. The capacitor takes the rest, and that is how the dots are drawn.

From 250 kHz to 1 MHz more than 90 % of the extra heat is in the upper switch, so that is where the game draws the sparks. The test also joins up the drawn wires and compares them with the netlist.

What the game leaves out:

- Each change-over costs the same on the screen. In a real converter turning on usually costs more than turning off, and both depend on the current at that moment.
- The short dead time in which neither switch is on, and conduction loss, which is in the temperature but has no waveform.
- Loss in the coil itself, which grows with ripple current and frequency.
- Temperatures assume 200 °C/W for the chip, and settle in under a second. The limits of 0.5 A and 65 °C are game values.

## buck

A switch, a 120 µH coil and a diode on three spots around one node, 24 Ω load, 100 µF, 100 kHz. All six arrangements, with the diode both ways round, from 12 V; the working ones also from 8 to 20 V. `waves` is one settled cycle, `starts` the first cycle from rest.

| Quantity | Largest error against ngspice |
|---|---|
| What each arrangement does, and which way the current runs in it | all the same |
| Output voltage | 0.05 V in a buck, 0.1 % in a boost, 0.03 V when it goes negative |
| Average coil current | 0.01 A |
| Voltage of the middle point through the cycle | 0.07 V |
| Coil current through the cycle | 0.01 A |
| Current into the capacitor through the cycle | 0.01 A |
| Connections in the drawing | the same as the netlist, tested |

What the game leaves out:

- Breakdown of the switch. The waveform leaves the screen, and the game gives no number.
- The capacitor breaks above its 50 V rating at once. A real one may last a while, or not.
- Low load, where the coil current stops for part of the cycle and the output of a boost climbs. The load here is large enough that it never does.
- Loss in the switch grows with switching speed; only its resistance is counted. A real boost above about 80 % on-time falls short of these numbers.
- Start-up. The scope shows the settled cycle at once, while a real output needs a few milliseconds. The rush of current that first fills the capacitor is not shown either.
- The ripple of the output, below 0.1 V, drawn as a straight line.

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

A full bridge on 360 to 430 V with a centre-tapped transformer, two diodes and an output filter, with ratios from 6.5:1 to 10:1, both pairs open for 60 to 600 ns, at 100 to 500 kHz. Its switches are ideal. A second netlist is one leg with two MOSFETs carrying 8 A, with different gate resistors and dead times. A third is the whole bridge with four MOSFETs. `run.py` also writes the list of connections that `sim/full-bridge/board.test.ts` compares with the drawing, after checking it against its own deck.

| Quantity | Largest error against ngspice |
|---|---|
| Output voltage, ideal switches | 0.4 V |
| Transformer voltage during a push | 0.5 V |
| Voltage after the diodes during a push | 0.3 V |
| Primary current | 1.2 A of 8 A, which is the magnetising current |
| Whether both switches of a leg conduct at once | every case the same |
| Output voltage, MOSFETs | the game is 0.5 to 1.9 V high |

With no dead time, the current from the bus reaches 233 to 661 A in ngspice. The game shows a failure and gives no number.

What the game leaves out:

- Real switches take 35 to 60 ns more to change over than the slowest one takes to open, so the real push is shorter and the output lower than drawn. Counting the whole dead time as lost gives too low a voltage. The page gives both estimates and says that the truth lies between them.
- How long a switch needs to shut depends on the load: 72 ns at 1 A, about 140 ns from 3 to 16 A. In the game each task has one fixed time for the slowest switch.
- The game accepts a dead time from 50 ns above the slowest switch, and 46 to 52 V. Both are values of this example, not rules for a real bridge.
- Ringing in the gap. Leakage inductance and the capacitance of the switches swing the transformer voltage around 0, and the drawing shows a flat 0.
- Body diodes, snubbers, gate drives and protection.
- The magnetising current, and drift of the core to one side when the two pushes are not equal. The page names the drift as a common mistake.
- The voltage in the gap after the diodes is −0.6 V in ngspice and 0 in the drawing.
- Resonance that could charge the switches during the dead time, so that they close without loss. Level 9 is about that.
- The playhead runs slower in the gaps, and dot sizes are not to scale. One rising formula sets them all, so a larger current never gets smaller dots.

## llc

Full-bridge LLC, 25 µH / 100 nF / 125 µH, 8:1, 48 V, 3 kW. The bus runs from 235 to 420 V and the resonant capacitor from 47 to 220 nF in the game, and the comparison covers both.

`NETLIST` in `run.py` is the circuit as it is drawn, tank and body diodes included. `sim/full-bridge/board.test.ts` checks the drawing against it, and the 23 periods below come from it.

| Quantity | Largest error against ngspice |
|---|---|
| Output voltage, 268 to 420 V in, 10 to 130 % load, 46 to 160 kHz | 2 % |
| Tank current, rms | 3.5 % |
| Time for the switch voltage to reach zero in one dead time | 40 ns |
| Coil current over a whole period | 2.6 A at a peak of 62 A; below 1.9 A in every period that is safe |
| Magnetising current over a whole period | 1 A |
| Voltage across a lower switch over a whole period | 9 V, and 26 V in the one case where the current runs out half way |

What the model leaves out: all losses, switch capacitance that changes with voltage, magnetising inductance that changes with temperature, burst mode at light load, and what happens between two operating points. The game jumps from one to the next.

What the screen changes: the 250 ns gaps are drawn wider than they are and played slower, and it says so. While the voltage still falls, the current is in the capacitance of the switches, which lies in the same place as the body diodes; the drawing shows it in the diodes from the start, and the page says so. The curve is squeezed above 55 V so that the summit stays in sight.

## phase-shift

Phase-shifted full bridge, 10 µH in series with a 5:1 transformer, a centre-tapped rectifier, a 12 µH output coil, 100 kHz, 48 V, 3 kW. The bus runs from 305 to 400 V, the series coil from 3 to 40 µH and the dead time from 40 to 400 ns in the game. The 84 periods below cover shifts from 27 to 171 degrees, 25 to 100 % load, 5 to 26 µH and the whole dead time.

`NETLIST` in `run.py` is the circuit as it is drawn, series coil and body diodes included, and `sim/full-bridge/board.test.ts` checks the drawing against it.

| Quantity | Largest error against ngspice |
|---|---|
| Output voltage | 0.15 V |
| Voltage left on the left leg when it closes | 6 V |
| Middle of the left leg over a whole period | 16 V |
| Middle of the right leg over a whole period | 21 V |
| Coil current over a whole period | 0.7 A at a peak of 19 A |

The right leg moves 400 V in about 50 ns at full load, so its 21 V are a matter of 3 ns.

What the model leaves out: all losses but a fixed drop of 0.9 V at the output, switch capacitance that changes with voltage, the capacitance of the rectifiers and its ringing with the series coil, a coil current that stops at light load, and what happens between two operating points. The game jumps from one to the next.

What the game simplifies: below 8 V a switch counts as closed without loss. All of the bus voltage back on the switch counts as a short, because the diode of the other switch conducts by then; anything in between is heat. The game shows no current for the short. The spare 20 ns, 10 % and 165 degrees are values of this example.

What the screen changes: gaps are drawn wider than they are and played slower, and it says so. While the voltage still moves, the current is in the capacitance of the switches, which lies in the same place as the body diodes; the drawing shows it in the diodes from the start, and the page says so.

## power-stage

The bridge of level 9 with other turns and another magnetising inductance: 6:1 to 12:1 and 50 to 400 µH, resonant coil and capacitor fixed at 25 µH and 100 nF, a chip that runs from 50 to 150 kHz. The bus runs from 252 to 420 V. The 27 periods cover right and wrong choices of all three rounds.

The netlist is that of `llc`, with the magnetising inductance and the winding of the ideal transformer as two parts, as this level draws them. `sim/full-bridge/board.test.ts` checks the drawing against it, including how the current splits between the two.

| Quantity | Largest error against ngspice |
|---|---|
| Output voltage | 1 V |
| Coil current over a whole period | 2.6 A at a peak of 39 A |
| Magnetising current over a whole period | 1 A |
| Voltage across a switch over a whole period | 18 V |

What the model leaves out is the same as for `llc`. Its curve is worked out in steps, so the danger line is good to about 50 Hz.

What the game simplifies: below 20 V a switch counts as closed without loss. More than 98 % of the bus counts as a short, anything in between is heat. The lowest frequency of the chip stays at 50 kHz, which is below the danger line of every good answer; the last card and the page say where it belongs. The spare 12 %, 9 A and 5 A are values of this example.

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
