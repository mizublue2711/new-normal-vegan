# AGENT.md — `new-normal-vegan` Architecture Lock

> **FIRST ACTION IN ANY NEW SESSION: Read `STATE.json` before exploring files. LAST ACTION BEFORE FINISHING ANY TASK: Update `STATE.json` (`completed_tasks`, changed architecture/paths, and `pending_followups`).**

This repository is a **Next.js 15 (App Router)** editorial archive application.

## Locked Architecture
- **Framework:** Next.js 15 (App Router) + TypeScript + Tailwind CSS v4 + Framer Motion (`motion/react`).
- **DO NOT** convert this repository to Vite or add `vite.config.*` / root `index.html`.
- **Styling Tokens:** All design tokens live exclusively in `theme/botanical-noir.tokens.ts` and `app/globals.css`. Do **not** hardcode hex colors or non-`0px` border-radius in React components.
- **Data & Schemas:**
  - `schemas/dish.schema.json` — Canonical JSON Schema for dish records.
  - `types/editorial.ts` — Canonical TypeScript interfaces (`BotanicalNoirDish`, `DishAngle`, `LocalizedString`, `DishIngredient`).
  - `data/dishes.json` — Production dataset (121 dishes) consumed by `store/useEditorialStore.tsx`.
  - `data/dishes.r2-ready.json`, `data/r2-media-index.json`, `data/stories-media.r2-ready.json` — Cloudflare R2 media manifests.
  - `data/dish_caption_mapping.json` — Audit log mapping each dish to Instagram caption sources with `confidence: "high" | "medium" | "unmatched"`.
- **Media Delivery:** Cloudflare R2 public bucket configured via `NEXT_PUBLIC_R2_BASE_URL` in `.env.local` (remote pattern registered in `next.config.ts`).
