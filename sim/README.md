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
