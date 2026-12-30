# Lesson games

A lesson with a game shows it at the top of its page. Register it in `index.ts` under the lesson id.

## Rules

- The first round has one control. Each later round adds at most one parameter. Anything not introduced yet stays fixed and hidden.
- A parameter gets a plain name, a unit and a visible effect first. The technical term and the formula wait for the discovery card.
- Playable within 10 seconds: no start screen, and the control is on the first screen at 390 px.
- A failure shows what broke and one hint. A retry starts at the step that failed.
- Physics lives in its own `physics.ts` without React, and `npm test` compares it with ngspice.
- Red is for high voltage only. Use amber for heat and faults.
- Draw no circuit that has not been checked connection by connection against its netlist.

## Kit

| File | What it does |
|---|---|
| `kit/Game.tsx` | `Game` runs the rounds: goal line, steps, fail card, stars, discovery card, final result, saved best stars, keyboard focus. `Stage` and `Dock` lay a round out |
| `kit/Slider.tsx` | One parameter: drag, − and +, arrow keys, linear or log |
| `kit/Plot.tsx`, `kit/wave.ts` | Live waveform with target bands and labels |
| `kit/Meter.tsx` | A value against its allowed range |
| `kit/hooks.ts` | `useSim` is the clock of a round, `useReducedMotion`, `useSize`, `ease` |
| `kit/kit.css` | Colours per course part, set by the `part` prop |

A round is a goal per step, a `View` and a `discovery`. The view calls `nextStep`, `win` or `fail`. No misses earns 3 stars, one or two misses 2, more 1.

`onComplete({ stars })` runs when every round has stars, and again on each later win. `stars` is the rounded average, 1 to 3.
