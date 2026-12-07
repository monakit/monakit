# MonaKit

A multi-format content platform and Astro template: knowledge cards, articles,
reveal.js slides, doodles (announcements) and courses, with Pagefind search,
RSS, a sitemap and generated OG images. Content is Markdown/MDX in the repo;
pages render on demand (SSR) on Vercel.

## Tech Stack

- **Astro 7** — `output: "server"`, Vercel adapter (`@astrojs/vercel`), Vite 8
- **Markdown** — the `unified()` processor from `@astrojs/markdown-remark`
  (Astro 7's default, Sätteri, cannot run the rehype plugins). MDX inherits it
- **React 19** islands — slide viewer, course sidebar, video player, copy
  button, image viewer, toasts (`sonner`)
- **Tailwind 4** (`@tailwindcss/vite`) + shadcn-style kit in
  `src/components/ui/` (`components.json`, `cn()` in `src/lib/utils.ts`)
- **reveal.js 6** — slides; Mermaid and math render client-side in
  `src/components/slide/slide-viewer.tsx`
- **Pagefind** — search index built from the content files by a script, not
  from the built HTML
- **@inox-tools/sitemap-ext** — dynamic routes add their entries with
  `sitemap()` in the page's frontmatter
- **Cloudflare Stream** (optional) — signed video URLs for courses
- **Biome** — lint + format; **Playwright** — e2e

## Repo

- `src/content/<collection>/` — content. `blogs`, `cards`, `slides`,
  `doodles` live in `YYYY-MM/` folders; the entry id (and URL) is the path
  without extension, e.g. `/blogs/2025-08/groq-code-cli-internal`
- `src/content/courses/<course-id>/` — `toc.md` (course + chapter order in
  `structure`), `NN-slug.md[x]` chapters (`theme:` makes a chapter a deck),
  `slides/` resources embedded with `<Slide id="…" />`
- `src/content.config.ts` + `src/schemas/content/` — collections and their Zod
  schemas
- `src/pages/` — routes; `[...slug].astro` per collection, `og-enhanced.ts`
  (OG images), `rss.xml.ts`, `search.astro`
- `src/components/`, `src/layouts/`, `src/lib/` (course, navigation,
  pagination, Cloudflare Stream), `src/themes/` (card and slide themes)
- `src/envSchema.ts` — `astro:env` schema, used by `astro.config.mjs`
- `src/assets/creations.json` — the products on `/creations`
- `scripts/` — `build-pagefind-index`, `export-slide-pdf`, `generate-stream-key`
- `e2e/` — Playwright specs (`*.e2e.ts`) against the dev server

## Toolchain

Node 24 (`.nvmrc`; Astro 7 needs ≥ 22.23.4). `pnpm` only, never npm/yarn.

```bash
export PATH=~/.nvm/versions/node/v24.19.0/bin:$PATH
```

## Coding Patterns

- Import from `src/` through the `@/` alias
- Frontmatter is validated by the Zod schemas in `src/schemas/content/`; a new
  field goes there first
- A new detail route for a collection calls `sitemap()` so its entries reach
  the sitemap (courses do not today)
- `src/pages/404.astro` is prerendered on purpose: one prerendered page makes
  Astro 7 run `astro:build:generated`, where sitemap-ext collects the
  `sitemap()` entries. Remove it and the sitemap loses every dynamic entry
- `compressHTML: true` is set on purpose: Astro 7's default (`"jsx"`) drops
  the whitespace between inline elements
- Env vars are declared in `src/envSchema.ts` and read through `astro:env`;
  Cloudflare Stream vars are optional and the site works without them
- Interactive UI is a React island; everything else stays `.astro`
- Anything a user can click shows the pointer cursor

## Commands

```bash
pnpm dev                 # dev server (http://localhost:4321)
pnpm build               # search index + production build (.vercel/output)
pnpm check               # astro check + biome + tailwind lint
pnpm fix                 # biome --write + tailwind fix (the pre-commit hook)
pnpm e2e                 # Playwright; starts its own dev server, or reuses one on :4321
pnpm e2e:report          # the last run, with traces of failures
pnpm export:slide <id>   # a deck as a PDF in exports/
```

- Astro 7 keeps one dev server per project. Under a coding agent `astro dev`
  backgrounds itself: check with `pnpm astro dev status`, stop it with
  `pnpm astro dev stop`, read it with `pnpm astro dev logs`. `pnpm e2e` and
  `export:slide` pass `--ignore-lock` to run their own foreground server
- `E2E_BASE_URL=https://… pnpm e2e` runs the suite against a deployed site;
  `E2E_PORT` changes the dev server port
- The e2e specs check the sample content by path (`e2e/content.e2e.ts`);
  update those paths when the sample content changes
- After a change: `pnpm check`, `pnpm e2e`, and `pnpm build` when it touches
  config, routes or integrations
