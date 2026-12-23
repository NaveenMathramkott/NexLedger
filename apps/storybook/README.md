# NexLedger Documentation Site (`@nexledger/storybook`)

A Next.js 16 documentation application covering the entire NexLedger project: design system, Supabase integration, web and mobile architecture, interaction flows and full screenshot galleries.

## Quick start

```bash
# from the repository root
npm install
npm run dev -w @nexledger/storybook     # http://localhost:3001
```

`predev` / `prebuild` runs `scripts/sync-assets.mjs`, which copies `assets/` into `public/assets/`.

```bash
npm run build -w @nexledger/storybook     # production build
npm run start -w @nexledger/storybook     # serve on port 3001
npm run typecheck -w @nexledger/storybook # tsc --noEmit
```

## Features

- **Standard docs layout** — persistent sidebar with grouped navigation, sticky top bar, “On this page” table of contents with scroll-spy, previous/next pagination and a mobile drawer.
- **Search** — `⌘K` / `Ctrl+K` opens a search dialog over page titles, descriptions, groups and keywords; arrow keys navigate and Enter opens.
- **20 documentation pages** across Getting Started, Architecture, Applications, Interaction Flows and Reference.
- **31 screenshots** (12 web, 19 mobile) with captions, full-size lightbox and keyboard arrow navigation.
- **Diagrams and code blocks** — architecture, data flow, ERD, onboarding, shared-package, realtime and mobile navigation diagrams built with Tailwind and Lucide icons.
- **NexLedger design language** — teal/emerald/navy palette, soft slate canvas, system font stack, short fades and lifts.

## Structure

```
apps/storybook/
├── assets/
│   ├── webScreens/            Source web screenshots (12 PNGs)
│   └── mobileScreens/         Source mobile screenshots (19 PNGs)
├── public/                    App icons (favicon, icon, apple-icon)
├── scripts/
│   └── sync-assets.mjs        Copies assets/ → public/assets/ (skips .DS_Store)
├── src/
│   ├── app/
│   │   ├── layout.tsx         Root metadata + icons
│   │   ├── page.tsx           Landing page
│   │   ├── globals.css        Tailwind v4 theme, animations, docs styles
│   │   ├── not-found.tsx      404 page
│   │   └── docs/
│   │       ├── layout.tsx     Wraps docs pages in DocsShell
│   │       ├── page.tsx       Introduction (/docs)
│   │       └── [...slug]/page.tsx  All other docs pages (SSG)
│   ├── components/
│   │   ├── brand.tsx          BrandMark / Brand
│   │   ├── docs-shell.tsx     Sidebar, search, TOC, pagination, mobile drawer
│   │   └── docs/              prose, code-block, gallery, diagrams, doc-header
│   ├── content/
│   │   ├── nav.ts             Single source of truth for navigation/search metadata
│   │   ├── registry.tsx       Maps slugs → content components
│   │   └── pages/             start, architecture, database, apps, flows, reference
│   └── lib/utils.ts           cn() helper
├── next.config.ts
├── postcss.config.mjs
└── package.json
```

## Adding or editing content

1. Add page metadata to `src/content/nav.ts` (slug, title, navTitle, description, group, keywords).
2. Create the content component in `src/content/pages/` using helpers from `@/components/docs/prose` (give every `H2`/`H3` a unique `id` so it appears in the TOC).
3. Register the slug → component in `src/content/registry.tsx`.
4. Put new screenshots in `assets/webScreens/` or `assets/mobileScreens/` and reference them as `/assets/...` (the sync script copies them before dev/build).

The docs site is presentation-only — it has no backend and does not import the ERP apps.
