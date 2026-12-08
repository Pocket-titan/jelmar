# `scripts/`

One-off maintenance scripts for the site. They are **not** part of `next build`
(except `convert-notebooks`, see below) and are run by hand when the underlying
data changes.

Everything here runs with **Bun** directly from the repo root — no separate
`package.json`, no `yarn`, no `ts-node`. Bun executes the TypeScript as-is and
resolves the `mdast-*` / `micromark-*` / `playwright` dependencies from the root
`node_modules`. Run them via the root scripts:

```sh
bun run convert-notebooks          # -> bun scripts/convert_notebooks.ts
bun run extract-linkedin-posts     # -> bun scripts/extract_linkedin_posts.ts
```

Shared types (`Notebook`, `NotebookCell`, `NotebookOutput`, …) live in
[`src/ts/notebook.ts`](../src/ts/notebook.ts) and are imported by both
`convert_notebooks.ts` and the renderer (`src/components/MDXContent/Notebook/Cell.tsx`).

---

## `convert_notebooks.ts` — notebooks → MDX

Reads every `content/notebooks/*.ipynb` and writes `content/markdown/<slug>.mdx`.
**Overwrites** the `.mdx` — treat notebook-derived posts as generated, edit the
`.ipynb` and re-run. This step also runs inside `bun run build`, so Vercel always
regenerates from the notebook.

```sh
bun run convert-notebooks              # all notebooks
bun scripts/convert_notebooks.ts foo   # only notebooks whose filename matches /foo/
```

What it does:

- **Frontmatter** comes from **cell 0**, which must be a *code* cell of `#`-prefixed
  lines wrapped in `---`:

  ```python
  # ---
  # title: Simulating an ice sheet
  # date: 2024-05-29
  # image: greenland_ice.png
  # excerpt: ...
  # ---
  ```

  If that block has no `title:`, the first `# Heading` line of **cell 1** (markdown)
  is used as the title and spliced in. The rest of that cell (byline, intro) is kept.
- **Stream outputs:** consecutive stdout/stderr chunks are merged into one output (like
  Jupyter's UI does), so a loop of `print`s renders as a single text block.
- **HTML outputs:** folium/branca maps (`<iframe srcdoc=…>`) are written to
  `public/notebooks/<slug>/output_<cell>_<output>.html` and rendered as a lazy
  `<iframe>` with an "open full screen" link (fixed map width made fluid). Pandas
  DataFrame tables are kept and rendered as styled tables. Other HTML > 100 KB is
  dropped (text/plain fallback stays).
- **Heading levels** are normalised so the shallowest heading in the notebook
  becomes `#`.
- **Code cells** are emitted as `<Cell cell={...} />` (source + metadata + outputs,
  JSON-serialised). The cell language is `metadata.vscode.languageId` or the kernel
  language.
- **First source line markers:**
  - `# hide` — cell is dropped from the MDX entirely.
  - `# fold` — cell is tagged `fold` (kept, marked for collapsed rendering).
- **Images** (base64 in the notebook) are written to
  `public/images/notebooks/<slug>/` and the `<Image>` / output `src` is rewritten
  to that path, with width/height resolved via `image-size`. Cell outputs can be
  `image/png` or `image/gif`, as `display_data` or `execute_result` (e.g. a bare
  `IPython.display.Image(...)` at the end of a cell). Remote (`http(s)://`) images in
  markdown are left as plain markdown images.
- **Footnotes** (`[^label]` + `[^label]: ...`) work across cells: a footnote defined
  once can be cited from any markdown cell (each cell is parsed separately, so the
  converter temporarily supplies the missing definitions during the parse).
- Markdown cells are re-parsed (math + GFM + MDX). A cell containing a raw
  multi-line `<Collapsed>…</Collapsed>` block trips the MDX parser and falls back
  to "naive mode" (the source is passed through verbatim) — this is expected and
  the output is still correct.

## `extract_linkedin_posts.ts` — LinkedIn feed snapshot

Produces `linkedin/linkedin_posts.json` (`{ posts }`), which the landing page
reads at build time (`pages/index.tsx` → `fetchLinkedIn`). Each post carries its
own `author` (`{ name, headline, profile_url, avatar }`) and, when it's a repost,
`reposted_by` (`{ name, profile_url }`) — otherwise `reposted_by` is `null`.
LinkedIn has no usable public API here, so the input is a **manually saved HTML
page**:

1. Log in to LinkedIn, open your own **activity / recent-posts** page.
2. Scroll down until it has loaded as many posts as you want captured.
3. Save it as `linkedin/linkedin.html` ("Save Page As" → *Web Page, Complete*).
   The file is large (~30 MB) and committed as-is. **Re-save it fresh every time**
   you re-run this — the `media.licdn.com` image URLs it contains are signed and
   expire after a few weeks (`?e=<unix ts>`), so a stale `linkedin.html` yields
   `403`s in step 4.
4. Install the browser once, then run the script:

   ```sh
   bunx playwright install chromium
   bun run extract-linkedin-posts
   ```

The script opens the saved file in headless Chromium and scrapes each top-level
`.feed-shared-update-v2` node — post text, like count, images, the actor block
(author name / headline / profile / avatar) and, if present, the
`.update-components-header` ("… reposted this"). It then:

- **Downloads every post image and every avatar** into
  `public/images/linkedin/` — post images under `<post-id>/`, avatars under
  `avatars/<hash>.<ext>` (deduped by URL, so the owner's photo is fetched once).
  The JSON is rewritten to those local `/images/linkedin/...` paths so the site
  never hot-links LinkedIn's expiring CDN. The whole directory is wiped and
  rebuilt on each run. For each `<img>` it tries `data-sf-original-src` (the real
  signed URL) first, then a `data:` image the page-saver may have inlined,
  skipping placeholder SVGs. A failed image is dropped with a warning.
- **Derives `date`** (ISO) for each post from the high 41 bits of the numeric
  activity id (`BigInt(id) >> 22n` = ms since epoch). A plain repost keeps the
  *original* post's id, so this is the date LinkedIn shows.
  `LinkedInActivity.tsx` renders "time ago" from `date` on the client so it never
  drifts; the scraped `time_ago` token ("6mo") is kept only as a server / no-JS
  fallback.

The selectors are LinkedIn's private class names and **will break when LinkedIn
changes its markup** — fixing them means updating the `querySelector` calls in
`extract_linkedin_posts.ts` (last needed when the actor markup dropped its
`span[aria-hidden]` wrappers).

---

## `hooks/pre-commit`

Git pre-commit hook that rebuilds `src/ts/script/script.js` from `script.ts` /
`theme.ts` and stages it if it changed, so the pre-paint theme script can never
ship stale. Install it once:

```sh
ln -sf ../../scripts/hooks/pre-commit .git/hooks/pre-commit
```
