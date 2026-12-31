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

A flyback from a 310 to 430 V bus: 60 primary turns, 6 mH, 65 kHz, 1.5 % leakage, a clamp of 15 kΩ, a diode at the output, and 2 to 16 secondary turns. The round played by hand is compared press by press, the later ones once the converter has settled, with the settings the rounds offer. `run.py` also writes the list of connections that `sim/flyback/board.test.ts` compares with the drawing, after checking it against its own deck.

| Quantity | Largest error against ngspice |
|---|---|
| Output voltage and core current, pumped by hand | 0.35 V and 0.03 A |
| Output voltage, settled | 7.4 %, and 4.5 % for what the rounds show |
| Peak current | 5.4 % |
| Voltage on the switch, spike included | 1.4 % |
| Voltage on the switch while the core gives | 0.7 % |
| Ripple at the output | 0.03 V |

The game is nearly always the higher one, so a real output is a little lower than drawn. For the example on the page it is 11.8 V instead of 12.0 V. The voltage on the switch, spike included, is the other way round: for what the rounds show, the game is 0.3 to 1.4 % too low, 556 V instead of 561 V in the example.

What the game leaves out:

- Saturation. The inductance stays the same up to 0.65 A, and the game calls anything above that a failure. A real core's current runs away gradually, and a hot core sooner.
- Losses in the windings, the core and the switch.
- The clamp and the leakage are in the netlist and in the numbers, but not in the drawing. The page says so. The spike is drawn as a flat step for as long as the clamp conducts.
- Ringing once the core is empty. The drawing shows the bus voltage across the switch.
- The rounds that are played by hand or show the first pushes draw no spike, and say so.
- The switch is rated 800 V, and the game treats 80 % of that, 640 V, as a hard line. A real switch does not fail exactly there. This and the 0.55 A are values of this example.
- Nothing regulates the output except the player.
- Current on the right is drawn as it would be on the left, so that the core has one current. The dots show the real one, not to scale: a larger current never gets smaller dots.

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

Full-bridge LLC, 25 µH / 100 nF / 125 µH, 8:1, 48 V, 3 kW. The bus runs from 268 to 420 V and the resonant capacitor from 33 to 330 nF in the game; the comparison covers 47 to 220 nF.

| Quantity | Largest error against ngspice |
|---|---|
| Output voltage, 268 to 420 V in, 10 to 130 % load, 46 to 160 kHz | 2 % |
| Tank current, rms | 3.5 % |
| Time for the switch voltage to reach zero in one dead time | 40 ns |

What the model leaves out: all losses, switch capacitance that changes with voltage, magnetising inductance that changes with temperature, burst mode at light load, and what happens between two operating points. The game slides from one to the next. Its drawing squeezes everything above 54 V so that the summit stays in sight.

## power-devices

One period of a boost stage that is switched hard: 1.5 kW from 200 V to a 400 or 440 V bus, 3 kW from 540 V to an 830 or 880 V bus, at 100, 180 and 200 kHz, with six devices at several chip sizes. Everything on the drain is in the netlist: coil, output charge of the switch, diode, 10 nH of wiring and the bus capacitor. `physics.ts` solves the two change-overs step by step and adds the resistance in between. `run.py` also writes the list of connections that `sim/power-devices/board.test.ts` compares with the drawing, after checking it against its own deck.

| Quantity | Largest error against ngspice |
|---|---|
| Heat of the switch, all of it | 4.3 %, and 6.3 % for chips under 60 mΩ |
| Heat of closing, and of opening | 0.16 W and 0.84 W; the second is a 40 mΩ silicon chip at 200 kHz that fails either way |
| Highest voltage, spike included | 4.2 % |
| Highest current when it closes | 3.1 % |

The game nearly always has the lower heat. Of the 60 runs, 58 pass or fail the same limits in both. The two others are a 200 mΩ silicon carbide chip at 180 and 200 kHz: just under 8 W in the game, 8.0 and 8.3 W in ngspice.

What the game leaves out:

- The rectifier and the mains. The input is held at one voltage, so that one period stands for all. A real PFC swings with the mains, and its heat is averaged over a half cycle.
- The heating itself. The resistance is that of a hot chip, and it stays the same however hot the chip gets. A real one rises with the temperature, which adds more heat.
- Reverse recovery. The diode is a silicon carbide one, and only the charge of its own capacitance counts. The page says what an ordinary diode adds.
- Heat is voltage times current at the terminals, as a double-pulse test measures it. What charges the switch's own capacitance is counted when it opens and is really burnt when it closes next. Over a period it is the same.
- Heat of opening is small only with a low current and a fast gate. Otherwise it has to be calculated and measured, also in a stage that closes without voltage.
- The gate drive is 15 Ω for every device. The gate is not drawn. That is level 15.
- 8 W and 80 % of the rated voltage are values of this example. So are all device values: generic, typical of public data sheets, and scaled with the size of the chip.
- A three-phase PFC does not look like this. The 830 and 880 V rounds borrow the boost stage to show one switch on such a bus.

## gate-drive

One hard-switched leg of a 400 V bridge: two silicon carbide switches with body diodes, a driver and a gate resistor each, 20 A of load, and 10, 12 or 20 nH of wiring. The lower switch takes the current over and gives it back. `physics.ts` solves both change-overs step by step. `run.py` has 89 settings, two of them at 440 V, and also writes the list of connections that `sim/gate-drive/board.test.ts` compares with the drawing, after checking it against its own deck.

| Quantity | Largest error against ngspice |
|---|---|
| Highest voltage, spike included | 3.3 % |
| Highest voltage on the gate that is off | 0.10 V |
| Lowest gate voltage | 0.02 V |
| Gap between one switch shut and the other one open | 0.9 ns, and 1.6 ns the other way round |
| Heat of both change-overs | 8.2 % from 6 Ω up, 12.2 % at 4 Ω |
| Waveforms, within 1.6 ns | 10 V, 1 A, 0.15 V on the gates |

The game nearly always has the lower heat and spike. So settings right at a limit can win in the game and just miss it in ngspice. The runs have eight of these, all within 4 %, and others in between are likely:

- 9 Ω in round 2 has 528 V against 520 V.
- 14 Ω in round 2 has 20.1 W against 20 W.
- In round 3, 7 Ω at −2 V, 8 Ω at −3 V and 9 Ω at −4 V (200 kHz), and 8 Ω at −1.5 V, 10 Ω at −3 V and 11 Ω at −4 V (180 kHz) have 20.5 to 20.8 W. At −1.5 V the lifted gate is also 0.05 V past its margin.

The page says that the results are approximate. It also says that the choice gets smaller at 440 V, the highest bus of level 14: 9 Ω then has 539 V in the game and 548 V in ngspice, and 14 Ω has 22.1 W and 22.7 W.

What the game leaves out:

- What a false turn-on really does. In the model it adds a moderate current and some heat, because the gate stays above the threshold for at most about 25 ns. A real part has a wider spread, a hotter spot and inductance in the gate path, and it can stay open. The game treats every false turn-on as the short that it can become.
- Inductance in the gate and source leads. In ngspice 10 to 20 nH in the gate path raise the bump by up to 0.22 V, and 1 to 5 nH in the source lead can deepen the dip by about 0.9 V. The page says that the gate rings.
- The highest positive gate voltage, which the game doesn't check, and how the threshold drifts under a negative gate.
- Heat while a switch is on, and the heating itself: "hot" is a lower threshold and nothing else.
- Both drivers and both switches are the same. Real ones differ, and the gap has to hold for the worst pair.
- The drawing shows only paths that conduct. Current that charges the capacitance of a blocked switch or diode is in the waveform.
- 520 V, 20 W, 60 to 100 ns, 1 V below the threshold and −6 V are values of this example, and so are all device values.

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
