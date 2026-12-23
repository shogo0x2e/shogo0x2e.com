# shogo0x2e portfolio

Static personal portfolio built with Astro and local Markdown content.

## Local development

```bash
npm install
npm run dev
```

Astro prints the local preview URL, normally `http://localhost:4321`.
Edits to `.astro`, CSS, or Markdown files are reflected automatically.

To inspect the production build locally:

```bash
npm run build
npm run preview
```

The same commands are available through Make:

```bash
make dev
make build
make preview
```

## Local performance evaluation

```bash
npm run lighthouse
# or: make lighthouse
```

`npm run lighthouse` builds the production site, serves `dist/` with
`astro preview`, and runs Lighthouse CI (mobile conditions) three times each on
`/`, `/ja/`, `/work/`, and `/ja/work/`. Reports are written to `.lighthouseci/`
(git-ignored) together with a machine-readable summary:

```bash
npm run lighthouse:summary
```

Baseline runs are kept in `.lighthouseci/baseline/`. Thresholds and evaluated
URLs live in `.lighthouserc.cjs`; the approach is documented in
`docs/adr/0001-local-lighthouse-and-image-performance.md`.

`npm run generate:images` derives responsive WebP versions of every image in
`public/images/` into `public/images/responsive/` (part of `predev` and
`prebuild`). The pages serve them through `src/components/ResponsiveImage.astro`
with `srcset`/`sizes`; the originals remain the fallback and are never replaced.

## Content

- Projects: `src/content/projects/<slug>/en.md` and `ja.md`
- Writing: `src/content/writing/<slug>/en.md` and `ja.md`
- Blog: `src/content/blog/<slug>/en.md` and `ja.md` (both locales required for
  every published post; `publishedAt` must match across the pair and is checked
  by `npm run validate:blog`, which runs in `prebuild`)
- Collection schemas: `src/content.config.ts`

## Blog

Add a post by creating an `en.md`/`ja.md` pair under
`src/content/blog/<slug>/` with frontmatter `slug`, `locale`, `title`,
`description`, `publishedAt`, `tags`, and optionally `updatedAt`, `heroImage`,
`ogImage`, and `draft`. Pages, tag archives, RSS (`/rss.xml`, `/ja/rss.xml`),
and D2-style OGP images for individual posts only (`/og/blog/<locale>/<slug>.png`,
generated at build time from local OFL fonts in `src/assets/ogp-fonts/` — no
network fetches) are generated automatically. Blog index and tag pages use the
site default `/og-image.png`. Push to `production` to deploy via Cloudflare Pages.
Draft posts (`draft: true`) are excluded from pages, RSS, and OGP routes.

English is served from `/`; Japanese is served from `/ja/`. Each translated
Markdown pair shares the same `slug`, dates, tags, images, and external links.
Set `locale: en` or `locale: ja` in frontmatter. The language switch keeps the
visitor on the equivalent page.

All Markdown in this repository must be safe for public release. Do not store
private employment, client, or product information behind a `draft` or
`private` frontmatter flag.

The previous static HTML prototype is preserved in `docs/mock/`.

## Deployment

Cloudflare Pages is connected directly to this GitHub repository. A push to
`production` triggers the production build and deployment.

- Framework preset: `Astro`
- Build command: `npm run build`
- Build output directory: `dist`
- Production branch: `production`
- Environment variable: `PUBLIC_GA_MEASUREMENT_ID`

## Blog likes (Cloudflare Pages Functions + D1)

Blog detail pages show a like button (`/api/likes/<slug>`) backed by a D1
database bound as **`LIKES_DB`**. The count is shared by slug across EN/JA.
The site stays static (`output: "static"`); `functions/` is deployed by
Cloudflare Pages alongside `dist/`. Without a binding the endpoint returns
`{ configured: false }` and the button falls back to a local-only preview
counter, so preview deployments work before D1 is set up.

To enable persistence:

1. Create the D1 database and apply the schema (once):

   ```bash
   wrangler d1 create shogo0x2e-blog-likes
   wrangler d1 execute shogo0x2e-blog-likes --file migrations/0001_create_blog_likes.sql --remote
   ```

   Do not commit a `wrangler.jsonc`/`wrangler.toml` with a placeholder
   `database_id` — Pages Git builds fail on an invalid one.

2. Bind it in Cloudflare Pages: project → Settings → Bindings →
   Add binding → D1 database, variable name **`LIKES_DB`**, database
   `shogo0x2e-blog-likes`. (Or provision the binding with the Wrangler CLI
   when creating the database.)

3. Redeploy. Verify with `curl https://shogo0x2e.com/api/likes/<slug>`.

Run the handler tests locally with `npm run test:likes`.

Before development and production builds, `scripts/generate-build-metadata.mjs`
generates the footer's `Last updated` value. Cloudflare Pages builds use the
commit identified by `CF_PAGES_COMMIT_SHA`; local builds use the current Git
HEAD. The generated TypeScript file is ignored and must not be edited or
committed.

Use Cloudflare Pages preview deployments for non-production branches. Do not
commit generated `dist/` files or deployment credentials.
