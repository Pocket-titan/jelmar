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

  If that block has no `title:`, **cell 1** (a markdown `# Heading`) is used as the
  title and spliced in.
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
  to that path, with width/height resolved via `image-size`.
- Markdown cells are re-parsed (math + GFM + MDX). A cell containing a raw
  multi-line `<Collapsed>…</Collapsed>` block trips the MDX parser and falls back
  to "naive mode" (the source is passed through verbatim) — this is expected and
  the output is still correct.

## `extract_linkedin_posts.ts` — LinkedIn feed snapshot

Produces `linkedin/linkedin_posts.json` (`{ bio, posts }`), which the landing page
reads at build time (`pages/index.tsx` → `fetchLinkedIn`). LinkedIn has no usable
public API here, so the input is a **manually saved HTML page**:

1. Log in to LinkedIn, open your own **activity / recent-posts** page.
2. Scroll down until it has loaded as many posts as you want captured.
3. Save it as `linkedin/linkedin.html` ("Save Page As" → *Web Page, Complete*).
   The file is large (~30 MB) and committed as-is.
4. Install the browser once, then run the script:

   ```sh
   bunx playwright install chromium
   bun run extract-linkedin-posts
   ```

The script opens the saved file in headless Chromium and scrapes
`.feed-shared-update-v2` nodes (text, timestamp, like count, images, author bio).
The selectors are LinkedIn's private class names and **will break when LinkedIn
changes its markup** — fixing them means updating the `querySelector` calls in
`extract_linkedin_posts.ts`.

---

## `hooks/pre-commit`

Git pre-commit hook that rebuilds `src/ts/script/script.js` from `script.ts` /
`theme.ts` and stages it if it changed, so the pre-paint theme script can never
ship stale. Install it once:

```sh
ln -sf ../../scripts/hooks/pre-commit .git/hooks/pre-commit
```
