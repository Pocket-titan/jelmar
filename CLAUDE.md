# CLAUDE.md

Guidance for AI agents working in this repo — the source for **jelmar.eu**, a personal
website (landing page, projects list, MDX/Jupyter blog).

## Stack

- **Next.js 14** using the **Pages Router** (`pages/`, `getStaticProps`/`getStaticPaths`).
  There is no `app/` directory despite `@app/*` / `@/*` tsconfig aliases pointing at one.
- **React 18**, **TypeScript** (strict), **styled-components** (SSR via `pages/_document.tsx`,
  SWC transform enabled in `next.config.mjs`).
- **next-mdx-remote 6** for blog content, **CodeMirror 6** for code blocks, **Temml** for math.
- Package manager: **Bun** for everything (`bun.lock`, `packageManager` pinned in `package.json`).
  `scripts/` has no `package.json` of its own — its deps live in the root `devDependencies` and
  Bun runs the `.ts` files directly (no `ts-node`, no yarn).
- Deployed on **Vercel** (`@vercel/analytics`). No CI config, no test suite. ESLint config is
  `.eslintrc.json` (`next/core-web-vitals`); `bun run typecheck` / `bun run check` self-verify.

## Commands

| Command | What it does |
| --- | --- |
| `bun run dev` | Next dev server. |
| `bun run build` | `convert-notebooks` → `next build`. Does **not** run `build-script` (the pre-commit hook keeps `script.js` fresh). |
| `bun run build-script` | `cd src/ts/script && webpack` — recompiles the inline dark-mode script (see below). |
| `bun run check:script` | Runs `build-script` then `git diff --exit-code src/ts/script/script.js` — fails if the committed artifact is stale. |
| `bun run convert-notebooks` | `bun scripts/convert_notebooks.ts` — regenerates `content/markdown/*.mdx` from `content/notebooks/*.ipynb`. |
| `bun run extract-linkedin-posts` | `bun scripts/extract_linkedin_posts.ts` — scrapes `linkedin/linkedin.html` → `linkedin_posts.json` + downloads images to `public/images/linkedin/` (Playwright). Re-save `linkedin.html` first; its image URLs expire. |
| `bun run lint` | `next lint`. |
| `bun run typecheck` | `tsc --noEmit` (covers `pages/`, `src/`, **and** `scripts/`). |
| `bun run check` | `typecheck` + `lint`. |
| `ANALYZE=1 bun run build` | Build with `@next/bundle-analyzer`. |

A git pre-commit hook (`scripts/hooks/pre-commit`, install with
`ln -sf ../../scripts/hooks/pre-commit .git/hooks/pre-commit`) rebuilds and re-stages
`src/ts/script/script.js` so theme edits can't ship a stale pre-paint script.

## Directory map

```
pages/
  index.tsx              Landing page. getStaticProps fetches GitHub events (api.github.com,
                         user "pocket-titan") + reads linkedin/linkedin_posts.json.
  blog/index.tsx         Post list. Reads all MDX via ts/files.readFiles().
  blog/[slug].tsx        Single post. readFile(slug) → <MDXContent>, TOC from headings.
  projects/index.tsx     Project list. Projects are a HARD-CODED array in src/ts/projects.ts.
  projects/[slug].tsx    Stub, unused ("project" placeholder).
  sitemap.xml.tsx, llms.txt.tsx  Dynamic (getServerSideProps) sitemap + llms.txt (AI-readable
                         profile summary built from ts/profile, ts/projects and blog posts).
  {rss,atom,json}.tsx    Feeds at site root. 2-line files: getServerSideProps =
  blog/{rss,atom,json}.tsx  makeFeedServerSideProps("<kind>") from src/ts/feed-handler.ts;
                         default export renders null. Same 6 routes, one shared impl.
  _app.tsx               ThemeProvider + ConfigProvider + GlobalStyle + Analytics.
  _document.tsx          styled-components SSR; inlines src/ts/script/script.js as a blocking
                         <script> to set the theme before first paint. Also favicon <link>s.

src/
  layouts/
    DefaultLayout.tsx    Header + children + Footer. Used by landing/blog list/projects.
    ArticleLayout.tsx    Blog post chrome: hero, breadcrumbs, sticky TableOfContents sidebar.
  components/
    MDXContent/          MDX renderer + custom components (see below).
    ConfigProvider.tsx   Client-side theme state + <-> localStorage("theme"), OS-pref listener.
    GlobalStyle.tsx      styled-components global CSS (reset + base + footnote/scrollbar styles).
    Header/Nav/MobileNav/Hamburger/DarkModeToggle   Navigation + theme toggle.
    GitHubActivity / LinkedInActivity / Activity    Landing-page feed widgets.
    Face / SpaceSvgs     Landing-page illustrations.
    SEO.tsx              <Head> meta/OG tags; takes light/dark theme-color.
  ts/
    files.ts             Blog content pipeline: read + serialize MDX, frontmatter, headings,
                         image dimension resolution. MARKDOWN_FOLDER = "content/markdown".
    theme.ts             LIGHT_COLORS / DARK_COLORS, BREAKPOINTS, SHADOWS, code themes, spacing.
                         Single source of truth for design tokens.
    utils.ts             capitalize, formatDate, keysToVariables (obj → CSS custom props),
                         generateFeed (feed lib), stringifyChildren, throttle.
    profile.ts           CV data (experience, education, skills, papers) + SITE_URL/SITE_NAME +
                         personJsonLd(). Feeds homepage JSON-LD, SEO defaults and /llms.txt.
                         Keep in sync with public/cv.pdf.
    projects.ts          The projects array (used by /projects and /llms.txt).
    feed-handler.ts      makeFeedServerSideProps(kind) — shared body of the 6 feed routes.
    notebook.ts          Shared Jupyter types (Notebook / NotebookCell / NotebookOutput …),
                         imported by scripts/convert_notebooks.ts AND MDXContent/Notebook/Cell.tsx.
    hooks.ts             useMediaQuery, useEditor (CodeMirror instance), useCssVariable.
    fonts.ts             next/font: Wotfard (local), Fira Code (local), IBM Plex Mono (Google).
    cm_merge_view.ts     CodeMirror merge/diff extension for <Code> with oldValue.
  ts/script/
    script.ts            Runs before paint: reads theme from localStorage/OS, sets CSS vars +
                         data-theme on <html>. Imports from ts/theme.
    script.js            COMMITTED build output of script.ts, inlined by _document.tsx.
                         Regenerate with `bun run build-script` after editing script.ts OR theme.ts.

content/
  notebooks/*.ipynb      Source of truth for notebook-based posts.
  markdown/*.mdx         Blog posts. Some are hand-written; some are GENERATED from notebooks
                         (convert-notebooks) — do not hand-edit generated ones.
data/                    SICOPOLIS spec headers for the ice-sheet post (only sico_spec* tracked).
linkedin/                linkedin.html (~30 MB manually-saved feed page, committed) + linkedin_posts.json
                         (`{ posts }`; each post has its own `author` + `reposted_by`). Post images and
                         avatars are downloaded by extract-linkedin-posts to public/images/linkedin/
                         (LinkedIn's CDN URLs are signed + expire); post dates are derived from the
                         activity id, "time ago" is computed client-side in LinkedInActivity.tsx.
scripts/                 Bun-run maintenance scripts + README + hooks/. No package.json (uses root deps).
public/                  Static assets: fonts/, images/, favicon_{light,dark}/, Temml-*.css, cv.pdf,
                         global.css (imported by _document, holds @font-face + Temml import).
```

## Blog content pipeline (`src/ts/files.ts`)

1. `readFiles()` reads every file in `content/markdown/`, `readFile(slug)` reads one
   (`.mdx` preferred, then `.md`).
2. Each file is `serialize()`d with remark plugins `[remarkMath, remarkGetCodeFile, remarkGfm]`
   and rehype `[rehypeSlug]`. `parseFrontmatter: true`.
3. `remarkGetCodeFile` is a custom plugin: a `<Code value="file:path/to/file" />` attribute
   (or `oldValue`) is replaced at build time with that file's contents.
4. `maybeFixFrontmatter` fills gaps: `title` from first `# heading` or slug; `excerpt` from
   first ~150 chars of body; `tags` → `[]`; resolves `image` to `{src,width,height}` by looking
   in `public/images/notebooks/<postname>/` then `public/images/`.
5. `getHeadings()` parses `##`/`###` lines for the TOC (levels 1–3, slugged with github-slugger).

`Frontmatter` type lives in `src/components/MDXContent/index.tsx`.

## MDX custom components (`src/components/MDXContent/index.tsx`)

Components available in MDX without import: `Code`, `Math`, `Note`, `Image`, `Cell`,
`FileTree`, `Collapsed`, `FootnoteLabel`.
HTML element overrides: `pre`/`code` → `<Code>` (CodeMirror, with language + optional
copy button + merge/diff view via `oldValue`), `blockquote` → `Quote`, `h1..h4` →
`ContentHeading` (anchor links), `a` → `ContentLink`, `ol` → `OrderedList`, inline `code`
→ styled `InlineCode`, `math-inline`/`math-display` classes → `<Math>` (Temml → MathML).
`<Cell>` renders a converted Jupyter cell (`{cell: {source, metadata, outputs}}`).

## Theming (important, and unusual)

- All colors are defined once in `src/ts/theme.ts` as `LIGHT_COLORS` / `DARK_COLORS`.
- `keysToVariables()` flattens those into CSS custom properties (`--color-primary`,
  `--color-gray-400`, `--color-code-hue-1`, …). Components reference `var(--color-*)`, never
  the JS objects directly (except pages passing `DARK_COLORS.background` to `<SEO>`).
- Three places set the vars, and they must stay consistent:
  1. `src/ts/script/script.ts` — pre-paint, no-flash. **Compiled to `script.js` and committed.**
  2. `ConfigProvider.tsx` — runtime toggle + OS-preference changes.
  3. `GlobalStyle.tsx` / `public/global.css` — static base rules.
- **If you change `theme.ts` colors, run `bun run build-script`** or the pre-paint theme will
  be stale (this happens automatically in `bun run build`, but not in `dev`).
- Breakpoints: use `p.theme.breakpoints.*` in styled-components (from `ThemeProvider`) or import
  `BREAKPOINTS` from `ts/theme`. Sizes in `BREAKPOINT_SIZES` (xs 320, sm 563, md 768, lg 1024, xl 1440).

## Path aliases (tsconfig.json)

`@components/*` & `components/*` → `src/components/*`; `@layouts/*` & `layouts/*` →
`src/layouts/*`; `@ts/*` & `ts/*` → `src/ts/*`; `src/*` and `public/*` map to themselves (no `baseUrl`, deprecated in TS 6, so bare `src/...` / `public/...` imports need these entries). Both prefixed and bare forms are used
interchangeably across the codebase. `@app/*` / `@/*` → `./app/*` (does not exist).

## Conventions & gotchas

- **Adding a blog post**: drop an `.mdx` in `content/markdown/` with frontmatter
  (`title`, `date`, `excerpt`, optional `image`, `tags`). For a notebook post, add the
  `.ipynb` to `content/notebooks/` and run `convert-notebooks`; the first code cell is
  frontmatter-as-comments, handled by `scripts/convert_notebooks.ts`.
- **Adding a project**: edit the `projects` array in `src/ts/projects.ts` (and add an
  image under `public/images/projects/`). Projects are not content files.
- `pages/projects/[slug].tsx` is an unfinished stub — projects currently only link out.
- The 6 feed pages share `src/ts/feed-handler.ts`; edit behaviour there, not per-file. Feed
  metadata (name, email, links) is hard-coded in `generateFeed` in `src/ts/utils.ts`.
- Notebook/cell types are shared via `src/ts/notebook.ts` — change the shape there and both the
  converter and `<Cell>` renderer see it. `scripts/convert_notebooks.ts` imports it by relative
  path (`../src/ts/notebook`), `Cell.tsx` by alias (`@ts/notebook`).
- Styling is exclusively styled-components + CSS custom properties. No CSS modules, no Tailwind.
- `styled-components` SSR is wired in `_document.tsx`; keep that `getInitialProps` intact.
- Landing page GitHub feed calls the unauthenticated GitHub API at build time — it can rate-limit
  and silently returns `[]` (see `fetchGithub`). LinkedIn data is a static committed JSON snapshot.
- **AI/recruiter readability**: `<Code>` renders a plain `<code class="ssr-code">` fallback into the
  server HTML (CodeMirror is client-only); `SEO` takes a `jsonLd` prop. Update `ts/profile.ts`
  whenever the CV changes, or the JSON-LD/llms.txt go stale. Do not edit visible page copy
  (bio, project text) for AI purposes — the owner's wording is intentional; use metadata instead.
- `src/components/MDXContent/SSRCode/` is an empty placeholder (see README TODO about SSR-ing
  CodeMirror/Temml to cut client bundle weight).
- `target: "es2017"` in both tsconfigs (`es5` is deprecated in TS 6); the compiled `script.ts` ships modern syntax (async/await, arrow fns, classes).

## Suggestions to make this repo easier to work in

Done (kept here as a record of why things look the way they do):

1. ~~De-duplicate the feed routes~~ → `src/ts/feed-handler.ts`, 6 two-line pages. Also fixed
   the `Content-Type`s (`application/rss+xml` / `atom+xml` / `feed+json`, was `text/xml` /
   `text/json`).
2. ~~Commit-time drift risk on `script.js`~~ → `bun run check:script` + `scripts/hooks/pre-commit`
   (auto-rebuilds & re-stages). `build-script` removed from `bun run build`.
3. ~~No linting/typecheck config~~ → `.eslintrc.json`, `bun run typecheck`, `bun run check`.
5. ~~Document the package manager~~ → Bun-only now; `scripts/package.json` + `scripts/yarn.lock`
   deleted, deps moved to root, `ts-node` dropped. `packageManager` pinned.
6. ~~`scripts/` lacks a README~~ → `scripts/README.md`.
7. ~~Type the notebook-cell metadata~~ → `src/ts/notebook.ts`, imported by both ends.

Still open:

4. **Move projects into content.** A `content/projects/*.mdx` (or JSON) source would match the
   blog pattern and replace the hard-coded array in `src/ts/projects.ts`; the unused
   `pages/projects/[slug].tsx` stub suggests this was intended.
8. **`script.js` is bloated.** `script.ts` → `ts/utils` → `feed` / `xml-js`, so the ~77 KB
   blocking pre-paint script is mostly the feed library. Split the theme helpers out of
   `ts/utils` (or have `script.ts` import `keysToVariables` from a leaf module) to shrink it.
