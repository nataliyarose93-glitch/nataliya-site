# Lesson games

Each folder is the game of one level. Register it in `src/levels/index.ts` under the lesson id.

## Rules

- The first round has one control. Each later round adds at most one parameter. Anything not introduced yet stays fixed and hidden.
- A parameter gets a plain name, a unit and a visible effect first. The technical term and the formula wait until the player has seen the effect.
- Playable within 10 seconds: no start screen, and the control is on the first screen at 390 px.
- A failure shows what broke and one hint. A retry starts at the step that failed.
- Physics lives in its own `physics.ts` without React, and `npm test` compares it with ngspice.
- Red is for high voltage only. Use amber for heat and faults.
- Draw no circuit that has not been checked connection by connection against its netlist.

## Kit

| File | What it does |
|---|---|
| `kit/Game.tsx` | `Game` runs the rounds: goal line, steps, fail card, win card, keyboard focus. `Stage` and `Dock` lay a round out; `<Stage wide>` is one column |
| `kit/Slider.tsx` | One parameter: drag, − and +, arrow keys, linear or log. `compact` when a round has more than one, `disabled` while a run plays |
| `kit/Plot.tsx`, `kit/wave.ts` | Live waveform with target bands and labels |
| `kit/Meter.tsx` | A value against its allowed range |
| `kit/hooks.ts` | `useSim` is the clock of a round. It ticks at most once per redraw, so a slow device never runs a tick with the last step or old settings. `useKept` is a setting that survives a retry, `useHandOn` moves the keyboard focus on after a guess, `useReducedMotion`, `useSize`, `ease` |
| `kit/useHold.ts` | A button that counts while it is held, by finger, mouse or Space |
| `kit/Scope.tsx` | Waveforms under each other on one time axis, with a playhead, or at a moment the round sets with `at`. Lanes carry the number of the part that causes them; `note` says cause and effect in numbers. `kit/lanes.ts` has its layout, so that a drawing beside it can use the same scale, as the core's curve in level 16 does |
| `kit/parts.tsx`, `kit/board.ts` | Circuit symbols, wires, lit loops and moving dots. A level keeps its own `board.ts` with pins and wires, and `sim/drawing.ts` compares it with the netlist |
| `kit/Bench.tsx` | The panel with the circuit beside a `Scope`, a line that says what happens now, and the pause button |
| `kit/usePlayhead.ts`, `kit/Pause.tsx` | The moment a `Scope` and the circuit beside it both show. Plays in slow motion, stops while held or paused |
| `kit/Guess.tsx` | `Guess` is one tap before the control unlocks, `Verdicts` says afterwards what happened and why. A wrong guess is not a miss |
| `kit/useTrial.ts` | Commit, watch the result for a moment, then win or fail |
| `kit/Trial.tsx` | A round of see, guess, use: scene, guess, controls, commit button. `useHandOn.ts` keeps the keyboard in the dock when a button is replaced |
| `kit/Panel.tsx`, `kit/useBeats.ts` | A drawing that follows a `Scope`, and a playhead that takes longer over short things |
| `kit/useDrawing.ts`, `kit/useHandOver.ts` | Draw a picture once from left to right, and pass the keyboard on when a question turns into a control |
| `kit/Explain.tsx`, `kit/Terms.tsx`, `kit/Tag.tsx` | Why it happened: short steps under the waveform just played, a formula that fills up, and `Tag` and `Span` that put its symbols on the drawings |
| `kit/Solve.tsx`, `kit/problem.ts` | A calculation that has to be right to go on: given values, entry, run, named slip, more help, new numbers. A level passes a `Problem`: tasks, `judge` and `help` |
| `kit/Entry.tsx`, `kit/numbers.ts` | Number fields. A touch screen gets two rows of keys in the page, because the phone's own keyboard would cover the waveform |
| `kit/Laws.tsx` | The formulas on the last card, set with `won.laws` |
| `kit/Brief.tsx` | New conditions next to the old ones, for a round without live feedback |
| `kit/Commit.tsx` | A control and the button that commits to it, conditions above and answers below. Enter does the same |
| `kit/drawing.tsx` | Pieces of a circuit: `Wires`, `Flow`, `Lit`, `Switch`, `Battery`, `No`, and `Bench` around it. Positions come from the level's `board.ts`; `sim/wires.ts` checks those against the netlist |
| `full-bridge/` | The 400 V bridge with transformer, rectifier and filter, for every level that has one. Say which switches are on, which way the current goes and how large it is. `room` leaves space for a tank. `bodies` draws the body diodes, for a level where current goes on while the switches are open, such as the LLC; `Tank` is its coil and capacitor. `SeriesCoil` is a coil alone, as in the phase-shifted bridge. `magnet` draws the magnetising inductance as a part of its own inside the transformer, with its share of the current. `sim/full-bridge` checks the drawing. Put `fb-scene` on the stage for its two colours |
| `flyback/board.ts`, `flyback/Circuit.tsx` | The flyback with its core and air gap. `sim/flyback` checks the drawing. Clamp and leakage are not drawn |
| `power-devices/board.ts`, `power-devices/Circuit.tsx` | A boost stage with one switch and its chip. `sim/power-devices` checks the drawing |
| `gate-drive/board.ts`, `gate-drive/Circuit.tsx` | One leg of a bridge with body diodes, drivers and gate resistors, and the capacitance inside each switch. `sim/gate-drive` checks the drawing |
| `kit/kit.css` | Shared styles. Colours follow the page's `data-tone`, so both themes work. The two switch states keep blue and teal on every page |

A round is a goal per step, a `View` and the `won` text. The view calls `nextStep`, `win` or `fail`, and stops its clock while `live` is false. All timing goes through `useSim`: a round has no timer of its own. `misses` lets it go easier on somebody who is struggling.

## See, guess, use

Levels 1, 4 and 16 are samples of this order:

1. The circuit and its waveforms are on screen from the first second and move together. Colour, number and playhead tie each waveform to the part that causes it.
2. A guess, then the control unlocks and the picture answers.
3. Limits drawn on the waveform, and a button to commit. Being in range by chance is not a win.
4. New conditions, with the old waveform still on screen and nothing moving until the player commits. A miss names the cause, and a retry has other numbers.

## Then why, and work it out

Level 4 is the sample. After a won round come `Explain` and `Solve`, as further steps of the same round:

1. `Explain`: one principle and one formula in at most four steps of two or three short sentences. Each symbol sits on the circuit or the waveform. Say where the formula comes from, its unit, and when it holds.
2. `Solve`: new numbers, entered before anything moves. The formula is on screen at first and behind a button (`recall`) in the last round.
3. A wrong answer stays on the picture, and `judge` names the slip. Then come other numbers and one more line of `help`. The last line is a worked example with the numbers of the explanation, never with those of the task, so nobody is stuck and nobody gets through by copying.
   Give `Solve` the explanation as `explain`: the player can open it again before, during and after an answer, and finds the task, the digits and the help as they were.
4. A round without `won` goes on without a card. The last one has `won.laws`.
5. Give each round a `path`, one or two words per step. The player then sees which round it is and what comes next, and the controls stay in sight on a low screen.
6. After the first try the formula appears by itself, with the values on the screen, as soon as the change is clear and the player lets go. Until then a line says what is still missing. The button says what comes next.

Keep `judge` and the tasks free of React and test them as `sim/mosfet-pwm/tasks.test.ts` does: the formula always passes, also rounded; every slip has its own name; no answer fits two tasks; no slip gives the right answer; guessing takes far longer than learning.

What the theory also has to do:

- Explain every symbol and unit in the step that first shows it. One letter means one thing in the whole level: `V` for the coil is not also the voltage on the switch.
- Put a condition with the formula it belongs to. An estimate that goes into a formula has its own condition.
- Say what a rough formula leaves out, how much that is here, and when it grows.
- Every step of the calculation has been shown before: also a formula turned round, and a change of unit such as 1 ÷ 1 µs = 1000 kHz.
- No line of help puts the numbers of the task into the formula. Test it with a player who types anything and copies the help: it must not get through.
- Text and picture show the same numbers. Where the picture stops, the text says so.
- An answer exactly on a limit is right, and the text says that a real design leaves a margin.
- A wrong answer says what the mistake does to a real supply.
- The way to the theory is on screen when it appears, also at 390 x 664, and its button says what comes. The explanation can be opened again during the calculation. The waveform that a formula or a result talks about is on screen with it (`useWaveInSight`).
- Every symbol in the picture has a name beside it. An effect that is normal must not look like a fault.
- Check made-up parts with ngspice: they have to be possible, and the simulation has to give the same answer.
- A safety sentence stays in the game when the calculation could make somebody do something dangerous. Others may move to the page, but none is dropped.

What a copy also has to do:

- Say on the page that the current colours are not wire colours. In mains wiring in China blue is neutral and green-yellow is protective earth, so a level with mains or bus voltage says it next to the drawing.
- Mark every limit as 本例, on the drawing and on the card.
- Say on the loss card what the mistake does to a real supply.
- Say on the page what the drawing leaves out, not only in `sim/README.md`.
- Check that the takeaway holds for the circuit it is carried over to.
- Dot size shows more or less current, not a measured value. In level 4 the capacitor's dots and the main dots use different formulas, chosen for a 1 A lamp. With other currents, choose the numbers again and check that a larger current never gets clearly smaller dots. `dotSize` in `buck/board.ts` and `pfc/board.ts` is one formula for every branch, tested over the whole range of that level.
- Where a picture is too slow to show the switching, as over a few mains cycles, draw the switch as a blur and the currents as averages, and say what blue and green stand for there.
- Check that the setting that solved the last round does not solve the new conditions as well.
- 想深入再看 says where each formula comes from in a few steps the player already knows, checks the units, says when it holds, and ends its example with why the result is enough. A test compares the numbers with the game.

Stars count the misses of the whole game: none earns 3, one or two 2, more 1. `onComplete({ stars })` runs once, after the last round. The page shows the stars, saves them, and has the discoveries, replay, next level and safety notes, so a game has none of these.
