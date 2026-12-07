# MonaKit

Multi-format content platform built with Astro, featuring knowledge cards, articles, presentations, announcements, and courses.

## Features

- **Knowledge Cards** - Research summaries with customizable themes
- **Articles** - Long-form blog content
- **Slide Presentations** - Interactive reveal.js presentations with Mermaid and math support, fullscreen mode, and PDF export
- **Doodles** - Release logs and announcements
- **Courses** - Structured learning with chapters, parts, slide chapters, and embedded slides
- **Video** - Course video support via Cloudflare Stream
- **Search** - Full-text search with Pagefind
- **Creations** - Product and link showcase
- **RSS Feed** - Auto-generated feed of all content
- **OG Images** - Dynamic Open Graph image generation
- **Sitemap** - Auto-generated sitemap

## Tech Stack

- Astro 7 (SSR, Vercel adapter, Vite 8)
- React 19
- TailwindCSS 4
- Reveal.js 6
- Pagefind
- Biome (lint + format)
- Playwright (end-to-end tests)

## Quick Start

```bash
npm create astro@latest my-astro-project -- --template monakit/monakit
```

## Development

Requires Node 24 (`.nvmrc`; Astro 7 needs Node 22.23.4 or later) and pnpm.

```bash
pnpm install
cp .env.example .env
pnpm dev
```

### Available Scripts

```bash
pnpm dev                 # Start dev server (http://localhost:4321)
pnpm build               # Production build (auto-builds search index)
pnpm build:search-index  # Build search index manually
pnpm build:analyze       # Build with bundle analyzer report
pnpm check               # Type check and lint
pnpm fix                 # Auto-fix issues
pnpm format              # Format files with Biome
pnpm e2e                 # End-to-end tests (Playwright, starts a dev server)
pnpm e2e:report          # Open the last e2e report
pnpm export:slide <id>   # Export a slide deck as a PDF into exports/
pnpm generate:stream-key # Generate a Cloudflare Stream signing key
```

The Vercel adapter does not support `astro preview`. To run the production
build locally, use `vercel dev` from the [Vercel CLI](https://vercel.com/docs/cli).

### End-to-end tests

`pnpm e2e` runs the Playwright suite in `e2e/` against the dev server. It builds
the search index, starts its own server (or reuses one on port 4321), and stops
it when done. Before the first run, install the browser:

```bash
pnpm exec playwright install chromium
```

```bash
E2E_PORT=4400 pnpm e2e                          # use another port
E2E_BASE_URL=https://yourdomain.com pnpm e2e    # test a deployed site
```

The content tests use the sample content by path (top of
`e2e/content.e2e.ts`); update those paths when you replace it.

## Slides

- **Fullscreen** — the button in the deck's bottom-left corner, or `F`; `Esc` exits
- **PDF export** — `pnpm export:slide 2025-09/agents-md-101` writes
  `exports/agents-md-101.pdf`. It takes a slide id or a path to the file, uses a
  running dev server or starts one, and accepts `--base <url>` and `-o <file>`

## Writing Content

The sample content doubles as the guide: the
[MonaKit in Action](src/content/courses/monakit-in-action/) course in this repo.
Read it here, or run `pnpm dev` and open `/courses/monakit-in-action`.

- [Content Types at a Glance](src/content/courses/monakit-in-action/02-content-types.md)
  — the content types and where each one lives
- [How MonaKit Is Structured](src/content/courses/monakit-in-action/03-structure.mdx)
  — the content pipeline and how a course is composed of `toc.md`, chapters, and
  [slide resources](src/content/courses/monakit-in-action/slides/architecture.md)

The frontmatter of each type is defined by the schemas in `src/schemas/content/`.
The sample is a short demo; the full course is
[MonaKit in Action](https://www.mymona.xyz/courses/monakit-in-action) on mymona.xyz.

## Video (Cloudflare Stream, optional)

Set `video` in a course's `toc.md` for a trailer, or put `<Video id="…" />` in a
chapter `.mdx` file. Videos play through signed URLs:

1. Set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in `.env`, and run
   `pnpm generate:stream-key` once. These two are used only by the script.
2. Add the `CLOUDFLARE_STREAM_KEY_ID` and `CLOUDFLARE_STREAM_PRIVATE_KEY` it
   prints, and your `CLOUDFLARE_STREAM_CUSTOMER_CODE`. All of them are listed in
   `.env.example`.

## Product Data

All creations data is defined in `src/assets/creations.json`.

## Sitemap

Pages that list entries add them with `sitemap()` from `sitemap-ext:config`
(see `src/pages/blogs/[...slug].astro`). Course pages are not in the sitemap yet.

## Working with AI coding assistants

`CLAUDE.md` (also read through `AGENTS.md`) gives coding assistants the stack,
the repo layout, the patterns to follow, and the commands to run.
