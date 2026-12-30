# Nataliya · 大功率开关电源设计教程

Chinese SPA for **nataliya.lol** — anonymous beginner course in high-power switching supply design, built around a 3 kW example (PFC + full-bridge LLC) and linked to a design workflow and a bench-test catalogue.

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

## Content

- `src/data/course.ts`: course parts and lessons. Lesson numbers, counts and previous/next follow the order of `COURSE`; ids are the addresses, so keep them stable
- `src/data/example.ts`: the example design. Values not designed yet stay empty and show as 待定. Use generic values and public sources only
- Moved lesson addresses go in `MOVED_LESSONS` in `course.ts`
- Any lesson about the primary side, the bus or bench tests sets `hazard`. Main lessons need no hardware: describe how engineers test, never steps for the reader to follow
- A lesson section with no body in `LessonPage.tsx` shows its one-line `outline`, marked 待写
- To add a lesson video, set `video` on the lesson: `src`, `poster` and WebVTT `captions`
- `src/data/safety.ts`: high-voltage labels, and for each bench test its safety label and its use on the example design
- `src/data/tone.ts` and `src/styles/tokens.css`: colour families, one per course part. Light is the default theme; put `data-tone` on an element to colour its cards, drawings and progress
- `src/data/glossary.ts`: glossary terms
- `src/data/workflow.ts`: 8 stages, review gates, cross-links to tests, failure-to-stage table
- `src/data/calculators.ts`: one calculator per stage
- `src/data/tests.ts`: 10 test entries with 9 knowledge sections each
- Every formula carries its validity condition. Do not add circuit schematics that have not passed an independent review.
- `src/lib/search.ts`: the search box covers lessons, stages (including formulas, checks and mistakes) and tests
- Brand: Nataliya (anonymous)

## Routes

Hash routes, so links work on any static host:

- `#/`: course home; `#/learn` scrolls to the lesson list
- `#/learn/<id>` and `#/learn/<id>/<section>`
- `#/start`: before you begin; `#/glossary` and `#/glossary/<term>`
- `#/workflow`: workflow overview
- `#/tests`: test gallery
- `#/stage/<id>` and `#/stage/<id>/<section>`
- `#/test/<id>` and `#/test/<id>/<section>`
