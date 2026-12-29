# Nataliya · 硬件工程师工作流程与测试手册

Chinese SPA for **nataliya.lol** — anonymous handbook of the power-electronics hardware workflow, with a bench-test catalogue as one of its stages.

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

- `src/data/workflow.ts`: 8 stages, review gates, cross-links to tests, failure-to-stage table
- `src/data/calculators.ts`: one calculator per stage
- `src/data/tests.ts`: 10 test entries with 9 knowledge sections each
- Every formula carries its validity condition. Do not add circuit schematics.
- `src/lib/search.ts`: the search box covers stages (including formulas, checks and mistakes) and tests
- Brand: Nataliya (anonymous)

## Routes

Hash routes, so links work on any static host:

- `#/`: workflow home; `#/workflow` scrolls to its stage board
- `#/tests`: test gallery
- `#/stage/<id>` and `#/stage/<id>/<section>`
- `#/test/<id>` and `#/test/<id>/<section>`
