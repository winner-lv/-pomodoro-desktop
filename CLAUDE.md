# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This repository contains two independent projects:

1. **Root** — A static blog ("墨言小栈") and personal resume site. Pure HTML/CSS/JS with no build step.
2. **`ai-hook-lab/`** — A Next.js 16 (React 19, Tailwind CSS 4) app for AI-powered React hook generation. Has its own `CLAUDE.md`.

## Root: Static Blog & Resume

### File structure
- `index.html` — Blog homepage listing 5 articles as linked cards
- `css/style.css` — Single stylesheet for the entire blog (CSS variables, article cards, article body, responsive)
- `js/main.js` — Scroll-to-top button visibility toggle (vanilla JS, IIFE pattern)
- `posts/*.html` — Individual blog articles; each references `../css/style.css` and reuses the same `<header>`/`<footer>` structure
- `resume.html` — Standalone resume page with inline `<style>` (no external CSS dependency). Print-friendly with `@media print` rules
- `images/` — Contains `luhan.jpg` (profile photo used by resume.html)

### How to work with it
- **No build step** — Open `index.html` in a browser directly, or serve via any static server (e.g., `npx serve .`)
- Blog posts are hand-written HTML files. To add a new post: create a new `.html` in `posts/`, copy the header/footer structure from an existing post, and add a corresponding card in `index.html`
- The CSS uses CSS custom properties defined in `:root` for theming — modify those to change the color scheme site-wide
- `resume.html` is fully self-contained (inline styles, no external resources except the avatar image)

### Design notes
- Chinese-language blog (zh-CN)
- Design system: soft red/pink background palette with green accents (`--accent: #059669`)
- Content width maxed at 720px, single-column layout
- Font stack prioritizes Chinese-friendly typefaces (PingFang SC, Hiragino Sans GB, Microsoft YaHei)

## `ai-hook-lab/` (Next.js App)

See `ai-hook-lab/CLAUDE.md` and `ai-hook-lab/AGENTS.md` for guidance. Key facts:

- **Before writing any code**, read the relevant guide in `node_modules/next/dist/docs/` — this Next.js version has breaking API changes vs. what you may know from training data
- `npm run dev` — Start dev server on port 3000
- `npm run build` — Production build
- `npm run lint` — Run ESLint
- Path alias: `@/*` maps to `./src/*`
- Uses Tailwind CSS 4 with `@tailwindcss/postcss`
- API route at `src/app/api/generate/route.ts`
- Client-side persistence via `src/lib/storage.ts` and `src/hooks/useLocalStorage.ts`

## `.claude/` Directory

Contains Claude Code configuration: skills (pptx, research-to-slides), agents (evidence-researcher), and settings. The `docs/superpowers/` directory stores plans and specs from Claude Code planning sessions.
