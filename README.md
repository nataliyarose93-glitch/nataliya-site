# Nataliya · 开关电源闯关

Chinese SPA for **nataliya.lol** — anonymous learning game about designing switching supplies. Visitors pick 100 W to 10 kW on the home page; the levels use one 3 kW example (PFC + full-bridge LLC). Linked to a design workflow and a bench-test catalogue.

## Stack

- Vite + React 19 + TypeScript

## Run

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Deploy

- `main` deploys to the live site automatically
- Pull requests get a Cloudflare preview URL
- `wrangler.jsonc` controls both
- `public/assets/404.html` makes a missing file a real 404 instead of the home page

## Content

- `src/data/course.ts`: course parts and levels. Level numbers, counts and previous/next follow the order of `COURSE`; ids are the addresses, so keep them stable
- `src/data/params.ts`: everything a player can set, with its visible effect, name and unit. A level lists what it `teaches` and one `rounds` entry per round: round one has one control, each later round adds one. `npm run dev` throws when a level uses a parameter no earlier level teaches
- `src/data/example.ts`: the example design. Values not designed yet stay empty and show as 待定. Use generic values and public sources only
- `src/data/power.ts`: how a supply is usually built at the power picked on the home page. Every limit has a reason and a public source, and `sim/power` tests them. At 3 kW it must agree with the levels
- `src/data/supply.ts`: the block diagram on the home page. A level lights up its `block`; `supplyAt` renames or moves blocks with the power but never drops one
- Moved lesson addresses go in `MOVED_LESSONS` in `course.ts`
- Any level about the primary side, the bus or bench tests sets `hazard`, which puts a warning next to the game. Main levels need no hardware: simulate how engineers test, never give steps for the reader to follow
- The page shows 小游戏制作中 and the plan from `course.ts` until a level has a game, and 待写 for text not written yet. A level without a game cannot be passed and shows no stars

### Adding a game

1. Write a component that takes `GameProps` from `src/levels/types.ts` and calls `onComplete({ stars })` with 1, 2 or 3 when the player wins
2. Register it in `src/levels/index.ts`: `'how-smps-works': { Game: lazy(() => import('./HowSmpsWorks')) }`. The same entry takes the written text: `found`, `example`, `mistakes`

Always load a game with `lazy(() => import(…))`. A deploy deletes the previous version's files, so `GameGuard` reloads an open page once when a game's file is missing, and shows a message with a 重新加载 button if that does not help. The main script and stylesheet cannot rescue themselves, so a small script in `index.html` does the same for them, with up to three reloads.

For the shared kit and the rules for rounds, see `src/games/README.md`. `npm test` checks game physics against the ngspice runs in `sim/`.

The page keeps the best stars, shows the result bar and mounts the game again for a replay. Show a parameter's effect first, then its name and unit; leave formulas to `example`. A failed round must never suggest that a real mistake at 400 V is harmless.

- `src/data/safety.ts`: high-voltage labels, and for each bench test its safety label and its use on the example design
- `src/data/tone.ts` and `src/styles/tokens.css`: colour families, one per course part. Light is the default theme; put `data-tone` on an element to colour its cards, drawings and progress
- `src/data/glossary.ts`: glossary terms
- `src/data/workflow.ts`: 8 stages, review gates, cross-links to tests, failure-to-stage table
- `src/data/calculators.ts`: one calculator per stage
- `src/data/tests.ts`: 10 test entries with 9 knowledge sections each
- Every formula carries its validity condition. Do not add circuit schematics that have not passed an independent review.
- `src/lib/search.ts`: the search box covers levels, stages (including formulas, checks and mistakes) and tests
- Brand: Nataliya (anonymous)

## Routes

Hash routes, so links work on any static host:

- `#/`: level map; `#/learn` scrolls to it
- `#/learn/<id>` and `#/learn/<id>/<section>`
- `#/start`: before you begin; `#/glossary` and `#/glossary/<term>`
- `#/workflow`: workflow overview
- `#/tests`: test gallery
- `#/stage/<id>` and `#/stage/<id>/<section>`
- `#/test/<id>` and `#/test/<id>/<section>`
