# levihuff.net

Personal portfolio website built with [Eleventy](https://www.11ty.dev/).

The career pages focus on help desk, desktop support and IT support. Claims and evidence limits are documented in the [credibility audit](docs/credibility-audit-2026-10-14.md). Current study is separate from earned credentials; personal labs and academic team projects are labeled.

Regenerate the downloadable resume with `python3 scripts/build-resume.py` (requires `reportlab`), then visually review the PDF. It shares career and experience data with the site. There is no configured lint script; `npm test` validates the build and data.

**Live site:** [levihuff.net](https://levihuff.net)

## Screenshots

### Homepage
![Homepage](docs/screenshots/homepage.png)

### Infrastructure
![Infrastructure](docs/screenshots/infrastructure.png)

### Projects
![Projects](docs/screenshots/projects.png)

### Blog
![Blog](docs/screenshots/blog.png)

---

## Quick start

**Requirements:** Node.js 22.22.2+ on the Node 22 line, Node 24.15+, or Node 26+ (CI runs on Node 22).

```bash
git clone <repo>
cd levihuff.net
npm install
npm start          # builds once, then serves with live reload at http://localhost:8080
```

No `.env` file or local secrets are needed for normal development. Page-view
tracking is disabled when `GOATCOUNTER_ENDPOINT` is absent.

### Page-view counts

Page views use [GoatCounter](https://www.goatcounter.com/), a lightweight,
cookie-free analytics service. When configured, every HTML page is tracked and
blog posts display their count beside the reading time.

1. Create a GoatCounter site and enable public visitor counts in its settings.
2. Add a GitHub Actions repository secret named `GOATCOUNTER_ENDPOINT`. Its
   value is the site's HTTPS count URL, such as
   `https://example.goatcounter.com/count`.
3. Deploy normally. The workflow passes the endpoint into the production build.

For local verification, set the same environment variable before running the
build. To display the count on another page, include
`components/view-count.njk` at the desired location. The endpoint is public by
design, but keeping it in the deployment setting makes analytics easy to disable
without a source change.

Run the browser tests with
`GOATCOUNTER_ENDPOINT=https://levihuff-test.goatcounter.com/count npm run test:browser -- view-count`
to verify the display with fixture responses.

---

## Tech stack

| Layer | Technology |
|---|---|
| Static site generator | Eleventy 4.0.0-alpha.13 security candidate (`eleventy.config.cjs`; official prerelease) |
| Templates | Nunjucks, Markdown (`markdown-it` + `markdown-it-anchor`) |
| CSS | Tailwind CSS 4.x (`@tailwindcss/cli`) |
| Client-side interactivity | Vue 3 CDN islands (project filter, blog tag filter) |
| Animations | Motion 15.x (CDN, ESM import, gated on `prefers-reduced-motion`) |
| Analytics | GoatCounter (optional, cookie-free page views) |
| Tests | Vitest 5.1.x |
| CI | GitHub Actions (tests, security scanning, deploy) |
| Deploy | FTP via `SamKirkland/FTP-Deploy-Action` |
| Hosting | Porkbun shared hosting |

---

## Repository layout

```
levihuff.net/
├── eleventy.config.cjs   # Eleventy config: plugins, filters, collections, transforms, passthroughs
├── tailwind.config.js    # Tailwind theme tokens, content globs, breakpoints
├── vitest.config.js      # Vitest config
├── package.json
│
├── src/
│   ├── _layouts/
│   │   ├── base.njk      # Site shell: <head>, nav, footer, dark theme bootstrap, Motion animations
│   │   └── post.njk      # Extends base; adds JSON-LD for blog posts
│   │
│   ├── _includes/
│   │   ├── components/
│   │   │   ├── nav.njk
│   │   │   ├── footer.njk
│   │   │   ├── project-card.njk
│   │   │   ├── experience-card.njk
│   │   │   ├── infra-card.njk
│   │   │   ├── skill-group.njk
│   │   │   └── landing/project-card-mini.njk
│   │   └── css/
│   │       └── tailwind.css    # CSS entry point; custom rules in @layer blocks
│   │
│   ├── _data/                  # Auto-exposed as Eleventy template globals
│   │   ├── analytics.js        # Optional GoatCounter endpoint from the build environment
│   │   ├── site.json
│   │   ├── navigation.json
│   │   ├── projects.json
│   │   ├── experience.json
│   │   ├── skills.json
│   │   ├── tools.json
│   │   └── infra.js            # Evidence-backed personal lab artifacts
│   │
│   ├── blog/                   # Markdown posts + index.njk listing (Vue tag filter)
│   ├── infrastructure/         # index.njk (hub) + entry.njk (paginated detail pages)
│   ├── tags/                   # index.njk (all tags) + tag.njk (per-tag pagination)
│   ├── images/                 # Passthrough: copied as-is to _site/images/
│   ├── fonts/                  # Passthrough: self-hosted woff2 fonts
│   ├── files/                  # Passthrough: resume PDF
│   ├── humans.txt              # Passthrough
│   ├── filters.js              # Eight Eleventy filter functions
│   │
│   ├── index.njk               # Homepage
│   ├── about.njk               # About page (includes the merged resume content)
│   ├── projects.njk            # Projects page (Vue category filter)
│   ├── resume.njk              # Redirect stub: /resume/ → /about/
│   ├── contact.njk
│   ├── feed.njk                # Atom feed
│   ├── sitemap.njk
│   ├── 404.njk
│   └── security-txt.njk
│
├── test/
│   ├── filters.test.js         # Unit tests for src/filters.js
│   ├── data.test.js            # Schema validation for src/_data/* (JSON + infra.js)
│   ├── blog.test.js            # Frontmatter validation for src/blog/*.md
│   └── build.test.js           # Full build smoke test (runs npm run build)
│
├── _site/                      # Build output: gitignored, FTP-deployed
├── docs/screenshots/           # README screenshots
│
├── .claude/                    # Agent harness: slash commands, skills, hooks (see AGENT_CONFIG.md)
├── .cursor/                    # Cursor rule + parallel review monitor agent
│
└── .github/workflows/
    ├── ci.yml                  # Run tests on PRs and non-main pushes
    ├── security.yml            # Security scans and daily dependency verification
    └── deploy.yml              # Test + build + FTP deploy + production smoke check
```

---

## Architecture overview

This is a pure static site. There is no application server. `npm run build` transforms `src/` into plain HTML, CSS, and assets in `_site/`, which is then deployed verbatim via FTP.

Two parallel build paths:

**Template pipeline**

```
src/**/*.{njk,md}
  └─ Eleventy (eleventy.config.cjs)
       ├─ Nunjucks renderer (layouts, components, pages)
       ├─ markdown-it (blog posts, with anchor links)
       ├─ Plugins: @11ty/eleventy-plugin-rss (Atom feed), @11ty/eleventy-plugin-syntaxhighlight (Prism)
       ├─ Filters (src/filters.js)
       ├─ Transforms (img width/height injection, lazy loading + fetchpriority)
       └─ Global data (src/_data/*, currentYear, buildDate, gitHash)
            └─> _site/**/*.html
```

**CSS pipeline**

```
src/_includes/css/tailwind.css
  └─ Tailwind CSS 4 CLI (scans src/**/*.{njk,md,html} for class names)
       ├─ Loads theme tokens from tailwind.config.js via @config
       ├─ Handles imports and vendor prefixing
       └─> _site/css/styles.css (minified in production builds)
```

`npm start` runs a full build first (so `_site/css/styles.css` exists before the 11ty dev server starts), then watches both pipelines in parallel. The `gitHash` global (short commit hash) cache-busts the CSS URL on every deploy.

**Client-side JavaScript:**

- Inline scripts in `src/_layouts/base.njk`: Motion One hero animation, mobile hamburger nav toggle, "back to top" button visibility, and the optional GoatCounter view-count display.
- Two Vue 3 islands: the project category filter on `/projects/` and the blog tag filter on `/blog/`. Vue is loaded as an inline ES module import pinned to `vue@3.5.43`. The version pin is the supply-chain guard (SRI cannot be added to inline `import()` statements), so do not change it to a floating range.

The standard external runtime dependencies are the two jsDelivr CDN loads:
Motion (`motion@15.0.2/+esm`) and Vue (`vue@3.5.47`). Configured
production builds also load GoatCounter's counter script and public count API.
There are no service workers or application backend.

---

## Data flow between major components

```
src/_data/*.json + infra.js   ←──── edit here to update content
       │
       │  Eleventy exposes every _data file as a template global
       ▼
src/**/*.njk / src/blog/*.md
       │
       │  Layouts wrap pages; components are included via {% include %}
       │  Filters (src/filters.js) transform values inline
       ▼
_site/**/*.html    ←──── static output, FTP-uploaded
```

**Concrete example, the infrastructure section:**

1. `src/_data/infra.js` exports an array available as `{{ infra }}` in any template.
2. `src/infrastructure/index.njk` groups entries by `section` and renders each via `{% include "components/infra-card.njk" %}`.
3. `src/infrastructure/entry.njk` paginates over the same array, generating one detail page per entry at `/infrastructure/<slug>/`.
4. Entries with `featured: true` also surface on the homepage.

**Collections** are defined in `eleventy.config.cjs`:
- `posts`: every `src/blog/**/*.md` file, used by `src/blog/index.njk` and `src/tags/tag.njk`
- `tagList`: deduplicated, sorted array of all tags across posts, used by `src/tags/index.njk`

**Filters** (defined in `src/filters.js`, registered in `eleventy.config.cjs`):

| Filter | Input → Output |
|---|---|
| `tagSlug` | Tag string → URL-safe slug |
| `imageDimensions` | Root-relative image path → `{width, height}` or `null` if missing |
| `dateReadable` | Date → `"June 1, 2024"` |
| `dateIso` | Date → ISO 8601 string; throws on invalid dates |
| `dateYMD` | Date → `"YYYY-MM-DD"` (sitemap) |
| `safeCdata` | String → escaped for CDATA in Atom feed |
| `readingTime` | Post content → `"N min read"` at 200 wpm |
| `jsonScript` | Value → JSON safe for embedding in an inline script |

**Transforms** (also in `eleventy.config.cjs`):
- `img-dimensions` adds `width`/`height` to `<img>` tags that lack them (via `imageDimensions`).
- `img-lazy-loading` sets `fetchpriority="high"` on the first image inside a blog post's `.post-content` and `loading="lazy"` on the rest.

---

## API endpoints and data layer

This is a fully static site. Configured builds read public view counts from GoatCounter.

### Data layer (build-time data API)

All structured content lives in `src/_data/` as JSON files plus one CommonJS module (`infra.js`). Eleventy exposes each as a template global automatically; the filename (without extension) becomes the variable name. `test/data.test.js` enforces the schemas below; breaking them will fail CI.

#### `site.json`

Global site identity consumed by `base.njk` on every page.

```json
{
  "name": "string (non-empty)",
  "url": "string (must start with https://)",
  "email": "string (must contain @)",
  "social": {
    "github": "string (must start with https://github.com/)",
    "linkedin": "string (must start with https://)"
  }
}
```

#### `navigation.json`

Array of nav items rendered by `components/nav.njk`. URLs must be root-relative (start with `/`). No duplicate URLs allowed.

```json
[
  { "label": "string (non-empty)", "url": "/root-relative-path/" }
]
```

#### `projects.json`

Array of project objects for `projects.njk` and the homepage featured cards. All fields below are required unless noted.

```json
{
  "title": "string",
  "featured": true,
  "category": "string",
  "stack": "string",
  "summary": "string",
  "description": "string (may contain HTML)",
  "image": "string (URL or root-relative path)",
  "imageAlt": "string",
  "imageWidth": 1200,
  "imageHeight": 800,
  "imageLoading": "lazy | eager",
  "imageClass": "string | null",
  "paragraphs": [{ "label": "string", "text": "string" }],
  "link": "https://... | null",
  "linkLabel": "string (required when link is non-null)",
  "meta": "string | null"
}
```

#### `infra.js`

CommonJS module exporting an array: the single source of truth for evidence-backed personal lab artifacts. Every entry renders a card via `components/infra-card.njk` and a detail page at `/infrastructure/<slug>/`.

```js
{
  slug: "kebab-case",                    // unique, /^[a-z0-9-]+$/, becomes the URL segment
  name: "string (non-empty)",
  section: "infrastructure | homelab | ai-ops",
  kind: "project | service",
  role: "string (one-line ownership statement)",
  stack: ["string", ...],                // non-empty array of non-empty strings
  status: "string",
  summary: "string (card copy)",
  details: [{ label: "string", text: "string" }],
  links: [{ label: "string", url: "/... or https://..." }],
  featured: true                         // featured entries surface on the homepage
}
```

Entry copy must not contain em dashes; `test/data.test.js` fails the suite if any appear (the same test also bans em dashes in every `.njk` template).

#### `experience.json`

Array of work history entries for `about.njk`. The three string fields are required and must be non-empty; `highlights` is an optional array of non-empty strings rendered as achievement bullets.

```json
[
  {
    "company": "string",
    "focusAreas": "string (role and date range)",
    "description": "string",
    "highlights": ["string (optional)"]
  }
]
```

#### `skills.json`

Array of skill groups for the skills section. Each group must have a non-empty heading and at least one item.

```json
[
  {
    "heading": "string",
    "items": [
      { "label": "string", "text": "string" }
    ]
  }
]
```

#### `tools.json`

Array of tool badges with uppercase category labels.

```json
[
  { "name": "string", "category": "UPPERCASE_STRING" }
]
```

---

## Environment variables

| Variable | Used by | When | Notes |
|---|---|---|---|
| `FTP_SERVER` | `deploy.yml` | CI deploy only | GitHub repository secret. Not needed locally. |
| `FTP_USERNAME` | `deploy.yml` | CI deploy only | GitHub repository secret. Not needed locally. |
| `FTP_PASSWORD` | `deploy.yml` | CI deploy only | GitHub repository secret. Not needed locally. |
| `FTP_SERVER_DIR` | `deploy.yml` | CI deploy only | GitHub repository secret. Not needed locally. |

No `.env` file is used. The local dev server requires no environment configuration. `security.yml` fails the build if a real `.env` file is ever tracked.

---

## NPM scripts

| Script | What it does |
|---|---|
| `npm start` | Full build, then watches 11ty and CSS in parallel with live reload |
| `npm run build` | One-shot production build → `_site/` (Eleventy + Tailwind `--minify`) |
| `npm run watch` | Watch both 11ty and CSS without starting a dev server |
| `npm run dev:11ty` | `eleventy --serve` only (CSS must already be built) |
| `npm run dev:css` | Tailwind watch only |
| `npm run watch:11ty` | `eleventy --watch` (no server) |
| `npm run watch:css` | Tailwind watch (same as `dev:css`) |
| `npm test` | Run the full Vitest suite once |
| `npm run test:watch` | Run Vitest in interactive watch mode |

---

## Testing

```bash
npm test           # one-shot run
npm run test:watch # interactive watch
```

Four test files under `test/`:

| File | Covers |
|---|---|
| `test/filters.test.js` | Unit tests for all seven functions in `src/filters.js` |
| `test/data.test.js` | Schema validation for all `src/_data/*.json` files and `src/_data/infra.js`; bans em dashes in infra copy and `.njk` templates |
| `test/blog.test.js` | Frontmatter validation for every `src/blog/*.md` (title, date, description, layout, tags, thumbnail existence) |
| `test/build.test.js` | Full build smoke test: verifies generated HTML/feed/sitemap, internal links, `<img alt>`, OG meta tags, minified CSS, passthrough artifacts |

**`test/build.test.js` runs `npm run build` in `beforeAll` and can take up to 2 minutes.** Run it before merging if you've changed templates, data files, or the CSS pipeline.

Always run `npm test` after any change. CI runs the full suite on every push and PR.

---

## Deployment

**Push to `main`** triggers `.github/workflows/deploy.yml`:

1. Install dependencies (`npm ci`)
2. Run tests and build (`npm run test && npm run build`)
3. FTP-upload `_site/` to the configured server directory
4. Smoke-check six public pages and five assets over HTTPS. The check verifies each page's canonical URL and CSS Git hash, and retries for hosting or cache delays. Exhausted retries fail the workflow after upload. The Actions run summary lists each failed URL and its expected result.

To run the same check locally, build and serve `_site/` (for example, `python3 -m http.server 3000 --bind 127.0.0.1 --directory _site`), then run:

```bash
node scripts/smoke-deploy.cjs http://127.0.0.1:3000 "$(git rev-parse --short HEAD)" 1
```

The optional final argument sets the number of attempts. Production uses five. The host-provided unknown-route 404 and the missing `/favicon.ico` are tracked separately from the deploy gate.

The deploy workflow keeps each site build for 30 days. Artifact names include the full commit SHA and workflow attempt. Confirm Porkbun restore behavior before enabling rollback, especially removal of obsolete paths and synchronization of the FTP deployment state.

### Browser, accessibility, and performance checks

Install Chromium with `npx playwright install chromium` and run `npm run test:browser`. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use an installed Chromium. Tests cover keyboard navigation, focus restoration, filters, reduced motion, static fallbacks, and axe checks on six routes. The browser suite uses the audited Vue package for the CDN module URL.

For a manual screen-reader pass, check that the mobile menu announces its expanded state, focus enters and returns from the menu, filter changes announce result counts once, and the no-JavaScript navigation and listings remain discoverable. Record the browser and screen-reader versions and any unexpected announcement or focus change.

After a production build, run `node scripts/check-resume.cjs` with Poppler's `pdftotext` installed to compare the built PDF against shared career data.

The December 14 baseline was measured with Lighthouse 13.8.0 and Chromium 154 in three local mobile-mode runs per route. Home scored 94–100 at 372 KB, Projects 79–87 at 1,142 KB, and Blog 74–85 at 1,487 KB. Transfer totals were stable across the three samples. Projects and Blog used their static fallbacks because Chromium could not load the CDN module in that run environment. The build suite gates the stable uncompressed HTML, CSS, and WOFF2 sizes. Full-page budgets and timing gates require repeated measurements with working CDN access.

### Site health monitoring

On the default branch, `site-health.yml` checks HTTP uptime, DNS resolution, TLS trust and expiry, and outbound links daily at 13:47 UTC. It can also be dispatched manually. New confirmed failures fail the run and use GitHub Actions notifications. Repeated failures stay quiet while the cached state is available. Recoveries appear in the run log. An evicted cache resets deduplication. Outbound links require two HTTP 404 or 410 responses before alerting. Access blocks and transient errors count as unverified.

To run the probe locally after a build, use `node scripts/check-site-health.cjs /tmp/levihuff-site-health.json`. The probe needs direct DNS and TLS and outbound HTTPS access. Monitoring and deploy smoke serve different purposes. The deploy smoke check also verifies the exact uploaded build using the CSS marker.

Use the [answer engine benchmark](docs/answer-engine-benchmark.md) for repeatable fact and citation checks. The same document records the access needed for a Search Console indexing digest.

A `concurrency` block queues concurrent `main` pushes rather than running them in parallel, preventing interleaved FTP uploads from corrupting the live host. Do not remove it.

**Push to any other branch / open a PR** triggers `.github/workflows/ci.yml`:

1. Install dependencies (`npm ci`)
2. Run tests (`npm test`)

**Pushes, PRs, and manual dispatch** run all jobs in `.github/workflows/security.yml`:

1. gitleaks secret scan over the full git history (config: `.gitleaks.toml`)
2. Guard against any real `.env` file being tracked
3. `npm run audit:ci` (fails on every known vulnerability, including development packages; no exceptions)
4. `node scripts/verify-registry-signatures.cjs` (verifies registry signatures and available provenance; retries only recognized transient fetch failures)

The default branch also runs the dependency audit and signature job daily at 09:23 UTC. Its required check name remains `npm audit (high+)`.

No manual deployment steps are required. Configure the four FTP secrets (`FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD`, `FTP_SERVER_DIR`) in the GitHub repository settings under **Settings → Secrets and variables → Actions**.

---

## Adding content

### Add a blog post

Create `src/blog/your-post-slug.md` with the required frontmatter:

```yaml
---
title: "Post title"
description: "One sentence summary shown in cards and meta tags."
date: 2024-06-01
tags: ["tag-one", "tag-two"]
layout: post.njk
thumbnail: /images/blog/your-image.jpg
---

Post body in Markdown.
```

All six fields are required. `test/blog.test.js` verifies them and checks that the thumbnail file exists on disk.

### Add an infrastructure or homelab entry

Append one object to `src/_data/infra.js` matching the schema in the [Data layer](#data-layer-build-time-data-api) section. That's it: the hub card, detail page, and (if `featured: true`) homepage card are all generated from the data. No template work needed. Run `npm test` to confirm schema validation passes.

### Add a project

1. Append an object to `src/_data/projects.json` matching the schema in the [Data layer](#data-layer-build-time-data-api) section.
2. Add the project image to `src/images/projects/` (or `src/images/` for a new subdirectory).
3. Run `npm test` to confirm schema validation passes.

### Add a page

1. Create `src/your-page.njk` with at minimum:
   ```yaml
   ---
   layout: base.njk
   title: "Page title"
   ---
   ```
2. If the page should appear in the nav, add an entry to `src/_data/navigation.json`:
   ```json
   { "label": "Your Page", "url": "/your-page/" }
   ```
3. If the page has internal links to other `_site/` paths, add a test assertion in `test/build.test.js` so they're verified on every build.

### Add or change a data file schema

If you add a new field to any `src/_data/` file, update the corresponding `describe` block in `test/data.test.js` to assert the new field. CI enforces the tests; unvalidated schema changes will silently go untested.

---

## Further reading

- [`CLAUDE.md`](CLAUDE.md) — Deeper architecture notes, filter documentation, template conventions, and AI assistant guidance.
- [`DESIGN.md`](DESIGN.md) — Design system: color tokens, typography scale, spacing, motion rules, and accessibility constraints. Read this before touching CSS or adding components.
- [`AGENT_CONFIG.md`](AGENT_CONFIG.md) — Index of the repo-level agent harness: slash commands, skills, hooks, and the Cursor review monitor.
- [`AGENTS.md`](AGENTS.md) — Codex-oriented contributor notes; a condensed companion to `CLAUDE.md`.
- [`PLAN.md`](PLAN.md) — Career positioning and evidence policy.
