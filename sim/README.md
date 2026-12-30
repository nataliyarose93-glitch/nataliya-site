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

## llc

Full-bridge LLC, 25 µH / 100 nF / 125 µH, 8:1, 48 V, 3 kW. The game is not built yet; the model is ready.

| Quantity | Largest error against ngspice |
|---|---|
| Output voltage, 280 to 420 V in, 10 to 130 % load, 46 to 160 kHz | 2 % |
| Tank current, rms | 3.5 % |
| Time for the switch voltage to reach zero in one dead time | 40 ns |

What the model leaves out: all losses, switch capacitance that changes with voltage, magnetising inductance that changes with temperature, burst mode at light load, and what happens between two operating points.
