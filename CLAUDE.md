# CLAUDE.md

Guidance for AI agents working in this repo — the source for **jelmar.eu**, a personal
website (landing page, projects list, MDX/Jupyter blog).

## Stack

- **Next.js 14** using the **Pages Router** (`pages/`, `getStaticProps`/`getStaticPaths`).
  There is no `app/` directory despite `@app/*` / `@/*` tsconfig aliases pointing at one.
- **React 18**, **TypeScript** (strict), **styled-components** (SSR via `pages/_document.tsx`,
  SWC transform enabled in `next.config.mjs`).
- **next-mdx-remote 6** for blog content, **CodeMirror 6** for code blocks, **Temml** for math.
- Package manager: **Bun** for the main app (`bun.lock`). The `scripts/` sub-project and the
  `build-script` step invoke **yarn** (`scripts/yarn.lock`). Match whatever a given `package.json` uses.
- Deployed on **Vercel** (`@vercel/analytics`). No CI config, no test suite, no ESLint config
  file (only `next lint` defaults).

## Commands

| Command | What it does |
| --- | --- |
| `bun run dev` | Next dev server. |
| `bun run build` | `build-script` → `convert-notebooks` → `next build`. |
| `bun run build-script` | `cd src/ts/script && webpack` — recompiles the inline dark-mode script (see below). |
| `bun run convert-notebooks` | Regenerates `content/markdown/*.mdx` from `content/notebooks/*.ipynb`. |
| `bun run extract-linkedin-posts` | Scrapes `linkedin/linkedin.html` → `linkedin/linkedin_posts.json` (Playwright). |
| `bun run lint` | `next lint`. |
| `ANALYZE=1 bun run build` | Build with `@next/bundle-analyzer`. |

## Directory map

```
pages/
  index.tsx              Landing page. getStaticProps fetches GitHub events (api.github.com,
                         user "pocket-titan") + reads linkedin/linkedin_posts.json.
  blog/index.tsx         Post list. Reads all MDX via ts/files.readFiles().
  blog/[slug].tsx        Single post. readFile(slug) → <MDXContent>, TOC from headings.
  projects/index.tsx     Project list. Projects are a HARD-CODED array in this file, not content.
  projects/[slug].tsx    Stub, unused ("project" placeholder).
  {rss,atom,json}.tsx    Feeds at site root. getServerSideProps writes XML/JSON, renders nothing.
  blog/{rss,atom,json}.tsx  Same feeds under /blog. All 6 feed files are near-identical copies.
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
linkedin/                linkedin.html (scrape input, gitignored-large) + linkedin_posts.json (tracked).
scripts/                 Standalone yarn/ts-node project: convert_notebooks.ts, extract_linkedin_posts.ts.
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
`src/layouts/*`; `@ts/*` & `ts/*` → `src/ts/*`. Both prefixed and bare forms are used
interchangeably across the codebase. `@app/*` / `@/*` → `./app/*` (does not exist).

## Conventions & gotchas

- **Adding a blog post**: drop an `.mdx` in `content/markdown/` with frontmatter
  (`title`, `date`, `excerpt`, optional `image`, `tags`). For a notebook post, add the
  `.ipynb` to `content/notebooks/` and run `convert-notebooks`; the first code cell is
  frontmatter-as-comments, handled by `scripts/convert_notebooks.ts`.
- **Adding a project**: edit the `projects` array in `pages/projects/index.tsx` (and add an
  image under `public/images/projects/`). Projects are not content files.
- `pages/projects/[slug].tsx` is an unfinished stub — projects currently only link out.
- The 6 feed pages are duplicated on purpose; change all of them together. Feed metadata
  (name, email, links) is hard-coded in `generateFeed` in `src/ts/utils.ts`.
- Styling is exclusively styled-components + CSS custom properties. No CSS modules, no Tailwind.
- `styled-components` SSR is wired in `_document.tsx`; keep that `getInitialProps` intact.
- Landing page GitHub feed calls the unauthenticated GitHub API at build time — it can rate-limit
  and silently returns `[]` (see `fetchGithub`). LinkedIn data is a static committed JSON snapshot.
- `src/components/MDXContent/SSRCode/` is an empty placeholder (see README TODO about SSR-ing
  CodeMirror/Temml to cut client bundle weight).
- `target: "es5"` in tsconfig; keep that in mind for the compiled `script.ts`.

## Suggestions to make this repo easier to work in

These are not done yet — mention them if relevant, or do them if asked:

1. **De-duplicate the feed routes.** Six near-identical files. Extract one handler
   (e.g. `src/ts/feed-handler.ts`) and have each page call it, or collapse to a single
   `pages/[feed].tsx` / API route.
2. **Commit-time drift risk on `script.js`.** Add a `postinstall`/pre-commit hook or a CI check
   that `build-script` output matches the committed `script.js`, so theme edits can't ship stale.
3. **No linting config.** Add an `.eslintrc` (even just `next/core-web-vitals`) and a
   `typecheck` script (`tsc --noEmit`) so agents can self-verify changes; `next.config.mjs`
   has a commented-out `ignoreBuildErrors`.
4. **Move projects into content.** A `content/projects/*.mdx` (or JSON) source would match the
   blog pattern and remove the hard-coded array; the `[slug]` stub suggests this was intended.
5. **`.nvmrc` / `engines` + document the package manager.** Bun for the app vs. yarn for
   `scripts/` and `build-script` is a surprising split; pin versions and say so.
6. **`scripts/` lacks a README.** Document that `linkedin.html` is a manually-saved logged-in
   LinkedIn feed page, and how to refresh the notebook/LinkedIn data.
7. **Type the notebook-cell metadata** shared between `scripts/convert_notebooks.ts` and
   `src/components/MDXContent/Notebook/Cell.tsx` (currently duplicated / `any`).
