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

## Content

- `src/data/workflow.ts`: 8 stages, review gates, cross-links to tests, failure-to-stage table
- `src/data/calculators.ts`: one calculator per stage
- `src/data/tests.ts`: 10 test entries with 9 knowledge sections each
- Every formula carries its validity condition. Do not add circuit schematics.
- Brand: Nataliya (anonymous)

## Routes

Hash routes, because the host has no SPA fallback:

- `#/workflow`, `#/tests`: sections of the home page
- `#/stage/<id>` and `#/stage/<id>/<section>`
- `#/test/<id>` and `#/test/<id>/<section>`
