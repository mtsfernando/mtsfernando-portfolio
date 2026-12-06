# MTS Portfolio (`mtsfernando.com`) — Project Context & Handoff

## 1. Project Overview

- **Subject:** Personal developer portfolio for **Thilina Fernando (MTS)** (`@mtsfernando`) — software developer, golfer, semi-professional racing driver, and meme enthusiast.
- **Migration:** Migrated off suspended AWS EC2 onto **Cloudflare Workers with Static Assets** ($0/month free tier) using the official Cloudflare CLI (`cf`) and `@cloudflare/vite-plugin`.
- **Repository:** `https://github.com/mtsfernando/mtsfernando-portfolio`

## 2. Mandatory Git Branching Workflow

1. Create a new branch from `develop`: `git checkout -b feature/<name> develop`
2. Build (`npm run build`) and verify visually across desktop, tablet, and mobile.
3. Merge `feature/<name>` into `develop` and push `develop`.
4. Deploy (`npm run deploy` / `npx cf deploy`) and verify on the live site (`https://mtsfernando.com/`).
5. Merge `develop` into `master` and push `master`.

## 3. Architecture & Key Files

- `cloudflare.config.ts` — Typed `cf` CLI config (`mtsfernando-portfolio`, compatibility date `2026-12-06`, custom domains `mtsfernando.com` and `www.mtsfernando.com`, observability logs & traces enabled).
- `vite.config.js` — Vite + `@cloudflare/vite-plugin`.
- `index.html`, `style.css`, `script.js` — Static portfolio app (zero heavy framework overhead), responsive across desktop, tablet, and mobile, with persistent light/dark theme toggle and interactive accessible role switcher.
- `public/` — `favicon.svg`, `robots.txt`, `sitemap.xml`.
- `.agents/skills/frontend-design/SKILL.md` — Project frontend design skill.

## 4. Visual Design System (`frontend-design` Skill)

- **Structure:** Sticky left identity rail + scrollable right editorial project/notes column on desktop, collapsing cleanly to a single column on tablets and phones.
- **Palette:**
  - Light mode (default): Studio Alabaster `#f7f8fa`, Surface `#ffffff`, Midnight Ink `#0f172a`, Muted Slate `#475569`, Motorsport Cobalt `#1d4ed8`, Apex Signal `#d6402b`.
  - Dark mode (`[data-theme="dark"]`): Deep Motorsport Navy `#0e131f`, Surface `#151c2c`, Ink `#f1f5f9`, Telemetry Blue `#60a5fa`, Paddock Signal `#f97316`.
- **Typography:** `Bricolage Grotesque` (display/headings) paired with `DM Sans` (body/UI).

## 5. Commands & Environment Notes

- `npm run dev` — Local Vite dev server (`http://localhost:5176`).
- `npm run build` — Build Cloudflare Worker bundle via `cf build`.
- `npm run deploy` — Deploy to Cloudflare via `cf deploy`.
- **Deployment Details:** See [DEPLOYMENT.md](./DEPLOYMENT.md) for Cloudflare Account ID, Zone ID, DNS cutover log, `cf auth login` minimal-scopes command, and live verification details.
- **Live Status (`2026-12-06`):** Deployed and verified over HTTPS on `https://mtsfernando.com/` and `https://www.mtsfernando.com/` (Worker `mtsfernando-portfolio`, Version `3bf09943-283a-4909-bfbc-5f5a4bc75901`).
