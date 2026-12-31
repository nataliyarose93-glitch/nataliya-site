# Reference simulations

Each folder has `run.py` (builds the netlist, runs ngspice, writes `reference.json`) and a test that compares the game's `physics.ts` with it. Needs ngspice and numpy; `npm test` needs only the saved JSON. All part values are generic.

`kit/` is different: `slow-device.test.ts` runs the shared game clock in jsdom, with up to 900 frames between two redraws.

`power` has no simulation. It checks the home page's figures and the limits in `src/data/power.ts`, and that 3 kW agrees with the levels.

## how-smps-works

Synchronous buck, 22 µH, 22 µF, 5 Ω lamp, 8 to 18 V in, two made-up logic-level MOSFETs.

| Quantity | Largest error against ngspice |
|---|---|
| Output voltage, 40 kHz to 1.8 MHz | 1.2 % |
| Output voltage at 3 MHz (dead time starts to count) | 2.5 % |
| Ripple voltage | 4 % |
| Heat in the switches, 5 V output only | 14 % |
| Share of the time the switch is on, 200 kHz | 0.002 |
| Heat in the linear supply | 0.6 % |

While the switch is on it turns 0.04 W into heat at a 5 V output, and while it is off less than 0.001 W. So the game draws its heat at the change-overs. The yellow areas above and below the lamp's line are equal within 6 %. The test also joins up the wires of both drawings and compares them with the netlists.

What the game leaves out:

- Losses in the inductor, capacitor, gate driver and controller. A real converter this size loses more than its switches alone, and still far less than the linear supply.
- A real filament's resistance rises as it heats. The lamp is a fixed 5 Ω.
- Capacitor ESR, which usually dominates ripple when the output capacitor is electrolytic.
- Temperatures assume 8 °C/W for the heat sink and 200 °C/W for the small converter chip, and settle in seconds instead of minutes.
- The waveforms are slowed down by 400,000. The battery in the second round drifts in seconds, so its waveform is a picture of each moment, not a recording.
- The dots show the average current. The coil's ripple and the 15 ns when both switches are off are not drawn.
- The heat spikes in the drawing are wider than the real 7 ns, because no screen can show that.
- A burnt-out lamp stops the current. The voltage stays, as it would with a real one.

## capacitor

A 6 V supply that fails for a moment, over and over, an 8 Ω charging resistor, and a capacitor in parallel with a constant-current load.

| Quantity | Largest error against ngspice |
|---|---|
| Lowest and highest voltage, 0.9 to 10 mF, 0.05 and 0.1 A, 30 to 120 ms without supply | 0.01 V |
| Voltage at any moment | 0.02 V |
| Capacitor current at any moment | 0.003 A |

`board.test.ts` joins up the drawn wires, compares them with the netlist, and checks which way the current goes through which parts.

What the game leaves out:

- A real computer behind a regulator draws more current as the voltage falls, and none while it is off. Here the current is constant until the capacitor is empty. ngspice would pull the voltage below zero, so those cases are not compared.
- Capacitor ESR and leakage, and the loss of capacitance with voltage in ceramic parts.
- The plates grow with the square root of the capacitance. That stands for the footprint of one type at one voltage and one height.
- About 20 times slower than real. 3 V, 3.3 V, the outages and the box are game values.

## inductor

12 V, a switch, a coil, a 4 Ω lamp in series, and one diode in any of six positions.

| Quantity | Largest error against ngspice |
|---|---|
| Coil current while the switch opens and closes | 0.06 A of 3 A |
| Coil current in rounds 2 and 3, 0.2 to 1.5 mH, 25 to 100 µs | 0.05 A |
| What happens with the diode in each position, and with none | all seven the same |
| Voltage across the open switch, with a path | 0.15 V |

`board.test.ts` joins up the drawn wires for every place of the diode, compares them with the netlist, and checks which way each current path goes through which parts.

What the game leaves out:

- Saturation. The inductance stays the same at any current.
- The breakdown of the switch. ngspice has none either, so the voltage spike is only shown as "several hundred volts", without a number to rely on.
- The lamp has the same resistance hot and cold, and includes the wire of the coil.
- The time and the heat of switching.
- Slow motion: the page says how many times slower each round runs. The band of 1 to 1.9 A and the time limits are game values.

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
- The second calculation puts in other switches with a round heat per cycle and a round conduction loss. They use the same sum as the chip in the netlist, but were not simulated.
- The enlarged change-over is the textbook turn-on into a coil: first the current rises, then the voltage falls. ngspice only has the heat of the whole cycle to compare it with.

`tasks.test.ts` works out every calculation from the numbers on the screen, tries every slip it names, and counts how far guessing gets.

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

A bridge and a boost converter from 220 V, 50 Hz mains to a 400 V bus, twice. `shapes` has a 12.5 µH coil at 50 kHz and one on-time per eighth of a half cycle; `events` has a 500 µH coil with a current loop, a 2 mF bus, and a load or a mains voltage that steps once.

| Quantity | Largest error against ngspice |
|---|---|
| Power and current of a half cycle, by its on-times | 2 % |
| Power factor | 0.001 |
| Current of one slice | 3 % |
| Every branch in the zoom on three switching cycles | 1.3 A, with peaks of 25 to 90 A |
| Bus voltage after a step, over 100 ms | 1.8 V of 400 V |
| Every branch in those 100 ms, averaged over the switching | 0.5 A |
| Connections in the drawing | the same as the netlist, tested |

The game counts 95 % efficiency and a power factor of 0.99, like the worked example below it: 3 kW takes 14.5 A. In `events` the resistances and a 50 W load that stands for iron and switching loss were chosen to lose about as much, 93.4 to 95 % at these loads. That share is an assumption, not a result.

What the game leaves out:

- The input filter. It turns the triangles of the coil into the current at the socket. The drawing has no filter, so its mains wires carry the triangles too, while the violet current is the average a filter leaves. The page says so.
- The first round uses a coil that runs empty in every cycle, so that each slice depends on its own column only. At 3 kW a real converter mostly keeps the current flowing and lets a control loop shape it, as the second and third rounds do.
- In the first round the bus stays at 400 V, whatever arrives.
- Switching ripple in the second and third rounds. A switching cycle is 2000 times shorter than the picture, so the switch is drawn as a blur.
- The voltage loop of a real converter, which does what the player does with the slider, and also brings the bus back to 400 V. The current changes only at a zero crossing, so that its shape stays intact.
- Inrush and pre-charge, the fuse, surge protection, and the isolated stage between the bus and the load.
- What happens below the mains peak (about 311 V): the diodes would then conduct straight into the bus. The supply stops at 350 V, before that.
- After a stop the bus stays where it is. A real one discharges slowly, over seconds to minutes, and stays dangerous for all of it.
- A runaway current. The game reports what the coil would reach, while a real switch or fuse fails long before.
- A breaker. The card says how long a real one may take.
- Slow motion: about 100 times slower for the mains, 125,000 times for the zoom.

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

## spec

Two events on the circuit of level 6 with its 2.4 mF bus: the mains sinks from 220 to 176 V over eight half cycles while the supply gives less below a chosen voltage, and the mains disappears for 10 to 20 ms. `run.py` reuses the netlist of `sim/pfc/run.py`, so the drawing is checked there.

| Quantity | Largest error against ngspice |
|---|---|
| Bus voltage at every eighth of a half cycle | 1.4 V of 400 V |
| Lowest bus voltage | 1.7 V |
| Mains current | 0.3 A |
| Current through the diode and the capacitor | 0.7 A |

What the game leaves out:

- What falls below the chosen voltage is the power the supply can give. The load is told at once and takes exactly that much. A real load has to be told by a signal; if it takes more, the supply limits its current and the output voltage sags. The loss card and the page say so.
- The isolated stage between bus and load and its loss of about 3 %, which would need 3 % more capacitance. The page says so.
- Efficiency is one number. A real supply loses a little more at low mains voltage, so its current is a little higher too.
- The mains sinks in 0.1 s in the picture, in a street in minutes or hours. A plug above 16 A takes minutes to hours to overheat, and the breaker may not trip at all.
- The outage begins at the lowest point of the bus, a quarter of a half cycle after a zero crossing, which is the worst moment. Its ripple at twice the mains frequency is included. The supply then recharges with at most 15.5 A, from the instant the mains is back; a real loop needs a few milliseconds more.
- A real capacitor also comes with a tolerance, often 20 %, on top of ageing. The game counts only 20 % for ageing.
- The stop at 350 V, the room for the capacitor, the 3 V below the lowest rush-hour reading and the 15.5 A are game values. A normal 220 V supply in China may fall to 198 V, where every winning design of round 1 gives less than 3 kW. The page says so.

## safety-spacing

**Round 1, voltages against earth.** `earth.py` runs the 3 kW supply of level 6 in ngspice with its neutral on earth and an isolated 48 V output whose negative wire is on earth, and writes `earth.json`. `earth.test.ts` joins up the drawn wires, compares them with that netlist, and checks that only the border in the middle of the transformer has no copper through it.

| Quantity | Largest error against ngspice |
|---|---|
| Bottom wire and bus against earth, every twentieth of a half cycle | 4 V |
| Their RMS values, 156 V and 324 V | 3 V |

**Rounds 2 and 3, distances.** Shortest paths between copper areas on a flat board. `run.py` lets a wave spread from the mains copper over a 0.05 mm grid (fast marching) and times its arrival; it needs only Python, no ngspice, and takes about 10 s on eight cores and a minute on one. The game traces corners instead. 28 random boards with a bump, a track, loose metal or a slot.

| Quantity | Largest error against the solver |
|---|---|
| Shortest way through the air | 0.05 mm |
| Shortest way along the surface, round a slot | 0.27 mm of 10.5 mm; the solver is always the longer one, and halving its grid halves the gap |

Where the distances come from. The numbers of the standard were taken from public secondary sources, not read in the standard itself, and the page says so. GB 4943.1-2022 is IEC 62368-1:2018 with changes.

| Number | Source and conditions |
|---|---|
| 8 mm along the surface | Table 17: 400 V RMS, up to 30 kHz, pollution degree 2, material group III: 4.0 mm basic, doubled for reinforced. The RMS value of the bus against earth is 324 V; the game takes the 400 V row |
| 5 mm through air | Game value. The standard gives 3 to 4 mm by its different procedures: overvoltage category II, mains up to 300 V, so 2500 V transients, pollution degree 2, reinforced, up to 2000 m |
| 6.5 mm at 4000 m | 5 mm times the altitude factor of IEC 62368-1 for 4000 m, 1.29, rounded up. GB 4943.1-2022 changes this: it assumes 5000 m unless the product says otherwise, and anything used above 2000 m takes the 5000 m factor, 1.48. That would be 7.4 mm. The page says so |
| 1 mm for a slot that counts | Table O.1: pollution degree 2 |
| 0.5 mm to spare, 0.5 mm between slot and copper | Game values; the board maker gives the real one |

What the game leaves out:

- The isolated stage is two closed boxes. Its switching voltage on the transformer is above 30 kHz, which needs a look at Table 18 as well. The page says so.
- Filter, fuse, protective earth, Y capacitors, the optocoupler of the feedback and the auxiliary supply. The last three cross the border too.
- The neutral is taken to be at earth voltage. A real one is a few volts off, and a socket may have live and neutral swapped.
- The board has one side. Inner layers, the other side, vias, component bodies and the inside of an optocoupler all have distances of their own.
- A spark or a leak in the game reaches the other side at once. A real board may work for years on too little distance before it breaks down.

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
| Copper loss | 0.5 %, and 1.9 % with a core that is nearly full |
| Core loss, against the improved Steinmetz equation | 7 %, always too high |

What the games leave out:

- The gap uses one simple fringing formula, good to roughly 10 %. The stray field beside the gap also heats nearby wire in a real part: at this size the closest turns lose an estimated 2 to 3.5 times the average. The page says so; the game does not count it.
- The knee stands for a generic power ferrite: half the inductance is gone near 0.4 T at 100 °C, later when cold. Real curves differ by material.
- Core loss comes from curves without direct current. With it, a real ferrite loses more.
- Temperature is one number for the whole part, from a rule of thumb for its volume, and settles in seconds instead of many minutes.
- The limits of 0.6 A, 6 A and 20 A and the core sizes are made up, and so is the rule that the core stays at or below 85 % of full. The 100 °C is the average winding limit for the lowest insulation class.
- The wire of `inductor-design` is a bundle of 0.1 mm strands. A solid wire of the same width would run far hotter.

## magnetics-basics

The whole circuit of the winch: 12 V in, 5 V out at 100 kHz, two made-up MOSFETs, the coil on its saturating core, 47 µF and a resistor for the motor. The core is the one of `magnetics`, at 100 °C. The game is compared at the average current that ngspice finds, because the switches take a little voltage and a motor drawn as a resistor then takes less current.

| Quantity | Largest error against ngspice |
|---|---|
| Highest current, saturated or not | 0.6 % |
| How full the core gets | 0.4 points of 100 |
| Motor voltage, which the game takes as 5 V | 3.5 % |

Within a cycle the motor's voltage moves by less than 1 %, so its current is drawn as steady. The test also joins up the drawn wires and compares them with the netlist.

What the game leaves out:

- Winding resistance, core loss and the heat of both. The core is always at 100 °C.
- The 15 ns when both switches are off, the swing of the load, and the extra current a motor takes to start.
- The gap is drawn wider than it is.
- A burnt switch stops the current. A real one often fails as a short circuit, and the loss card says so.
- The dots show more or less current with one formula for all paths, 9·√(current ÷ limit), so a larger current never has smaller dots.

## inductor-design

The coil of one 1.5 kW half of the PFC, in the circuit that `pfc` draws. `run.py` simulates half a mains cycle with every part of that circuit, 1000 switching cycles each: the bridge, a coil that saturates, the switch, the diode and a 1 mF bus. A control loop keeps the average current in the shape of the mains.

| Quantity | Largest difference against ngspice |
|---|---|
| Highest current of the half cycle | 1 % from 18 turns up, 4 % at 12 turns |
| Lowest and highest current in one switching cycle | 0.1 A and 2.5 % |
| Flux density | 0.006 T |
| RMS current of the worked example | 9.2 A in both |
| Coil, switch and diode in the zoom | 0.7 A |
| Connections in the drawing | the same as the netlist of `pfc`, tested there |

Past the knee the current is very sensitive: with half the gap, the game says 25 A and ngspice 21 A at nearly the same flux. Both are over the limit of 20 A.

The diode stops the current at zero, so with few turns, or near the zero crossing of the mains, the coil runs empty before the next cycle. `physics.ts` counts that in the peak and in both losses.

What the game leaves out, besides the points under `magnetics`:

- The input filter, the fuse, the control and its current limit, and the other half of the PFC.
- Inrush. When the mains is switched on, it fills the empty bus capacitor through the coil before the switch works. The page says so.
- Warming up takes 2.6 seconds instead of many minutes. Before 通电 the first two rounds show the settled state and call it 预演.
- The zoom runs 250,000 times slower. The half cycle above it is a still picture: a thousand cycles make a band.
- Temperature of the wire next to the gap, and switching loss.

## transformer-design

The LLC transformer of level 9 on a core about the size of an ETD49: 8:1, 100 kHz, 3 kW, litz primary, 0.3 mm foil secondary, copper at 100 °C. Core loss, saturation, gap and inductance come from `src/games/magnetics/physics.ts`; this folder checks the winding. Its `run.py` also needs scipy.

| Quantity | Largest error, arrangements with up to 4 + 4 layers |
|---|---|
| Foil loss against ngspice, one dimension | 0.5 % |
| Leakage inductance against ngspice, one dimension | 2 % |
| Foil loss against a field solver in two dimensions | 16 %, mostly too high |
| Leakage inductance against the same solver | 17 %, too high |
| Primary current against the converter in ngspice | 7 % rms, too low; drawn waveform within 0.5 A of a 14.5 A peak |
| Flux in the core against the same circuit, at any moment | 0.006 T |

The scene shows the full bridge of level 9 with its tank. The waveforms are the converter at resonance with 25 µH in all: a square wave on the winding, a straight-line flux, the magnetising current that `src/games/magnetics/physics.ts` gives for that flux, and a primary current that is one sine wave, late by the magnetising part. The order of the layers does not change them. A leakage that is off target would make a real controller move its frequency; the picture does not follow, and the page says so.

**The rule to learn, and the last step.** Heat and leakage follow the height of the field hill, counted in layers that push the same way. Half the height leaves about 30 % of the leakage. The last step hides hill, heat and leakage until the part is sent in, and asks for the leakage of a hill of three layers (4 + 4 layers, coil of 19 µH) or, on the next try, of two (3 + 3 layers, coil of 22 µH). Of the orders with that height that fit, 6 of 7 and 4 of 5 win with 0.5 mm; every other height fails, and the card says in which direction. No order that solved an earlier step solves the job that follows. All of this is tested.

What the game leaves out:

- The bare margins at both ends let the field spread, so real leakage is lower than the game says. The game's target bands are narrower than this error: they make a puzzle, not a tolerance. A real design measures the leakage and corrects it.
- Heat from the fringing field at the gap, in the leads and in the turns' ends. The magnetising current heats the primary as an even current. It is not in the field, which costs about 0.5 W in one dimension. Near the gap it is much worse: for the arrangements that meet the heat and leakage of a task, `fringe` in `run.py` adds 4 to 21 W with a primary layer next to the centre leg and 21 to 38 W with a foil there, up to more than the whole loss the game shows. With it, every design that wins rounds 2 and 3 is over the limit it was held to; a test checks that, and the page and the cards say it. It is a flat estimate, for the size of the problem only. The inspection therefore turns down a foil next to the gap. The watts on screen still leave out the rest, and it can change which of the remaining arrangements is coolest, so a winning order is not a recommendation.
- Harmonics, winding temperature and its feedback on resistance, and cooling: a hot spot inside the winding can matter more than total watts. In still air a core this size rises about 8 to 11 °C per watt, so every winning design needs a fan or a heat sink. The page says so.
- Capacitance between the windings, which grows with every place they meet and carries common-mode noise. The page says so.
- The dead time, the switch capacitance and the output filter. The page names the dead time.
- The insulation rule is one number, 0.4 mm, for this example only. It is also the least thickness IEC 62368-1 allows for a single layer of reinforced insulation, so the page says that thickness is only one part. Several thin layers and frequencies above 30 kHz have other rules. The game accepts a design from 0.5 mm, so that nobody wins on the bare minimum; the extra 0.1 mm is a game value. The 8.5 mm for the winding is what the window leaves after the former and some slack. The margins stand for creepage and cannot be changed. Insulation to the core, leads, layer counts and the withstand test are named on the page and not modelled. Every task fails on thin insulation before anything else is looked at, and a test covers all arrangements.
