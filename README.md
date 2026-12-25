# Nataliya · 硬件测试知识卡片

Chinese UI MVP for **nataliya.lol** — anonymous brand knowledge cards for common power-electronics / hardware tests.

## Stack

- Vite + React 19 + TypeScript
- Single-page UI (hero + test catalog + expandable knowledge sections)

## Run locally

```bash
cd /agent/nataliya-site
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

## Build

```bash
npm run build
npm run preview   # optional: serve production build
```

## What’s included

- Brand-first Chinese landing (Nataliya)
- 10 test entry points (双脉冲、栅极驱动、电压/电流纹波、开关尖峰、效率、温升、动态响应、过流保护、绝缘耐压)
- Each card: 测试目的、适用对象、所需设备、设备选型依据、接线方法、测试步骤、关键指标、注意事项、常见错误
- Placeholder content is short realistic Chinese stubs (structure complete)

## Notes

No GitHub/Origin remote required for this MVP — develop and run on the local VM.
