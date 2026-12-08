import path from "path";
import fs from "fs/promises";
import { writeFileSync, mkdirSync, readFileSync } from "fs";
import { fileURLToPath } from "url";
import { gfm } from "micromark-extension-gfm";
import { mdxjs } from "micromark-extension-mdxjs";
import { fromMarkdown } from "mdast-util-from-markdown";
import { mdxFromMarkdown, mdxToMarkdown } from "mdast-util-mdx";
import { mathFromMarkdown, mathToMarkdown } from "mdast-util-math";
import { gfmFromMarkdown, gfmToMarkdown } from "mdast-util-gfm";
import { math } from "micromark-extension-math";
import { toMarkdown } from "mdast-util-to-markdown";
import { map } from "unist-util-map";
import { imageSize } from "image-size";
import type {
  Notebook,
  NotebookCell,
  NotebookOutput,
  NotebookOutputData,
} from "../src/ts/notebook";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MARKDOWN_FOLDER = "content/markdown";
const NOTEBOOK_FOLDER = "content/notebooks";

async function main() {
  process.chdir(path.resolve(__dirname, ".."));
  await convertNotebookFiles(process.argv[2]);
}

main();

async function convertNotebookFiles(glob?: string) {
  let notebookFiles = (
    await fs.readdir(path.resolve(process.cwd(), NOTEBOOK_FOLDER), {
      withFileTypes: true,
    })
  )
    .filter((file) => file.isFile() && (glob ? file.name.match(glob) : true))
    .map((file) => file.name);

  console.log(`Converting ${notebookFiles.length} notebook files to MDX...`);

  for (let file of notebookFiles) {
    const source = await readNotebookFile(file);

    const extension = path.extname(file);
    const slug = file.replace(extension, "");
    await fs.writeFile(
      path.resolve(process.cwd(), `${MARKDOWN_FOLDER}/${slug}.mdx`),
      source
    );
  }

  console.log("Done!");
}

function fixHeadingLevels(cells: NotebookCell[]): NotebookCell[] {
  let minLevel = 99;

  const markdownCells = cells
    .filter(({ cell_type }) => cell_type === "markdown")
    .forEach(({ source }) => {
      const headingLines = source
        .map((line) => line.match(/^##*\s/))
        .filter((x) => !!x)
        .map((x) => x![0].trim().length);

      for (let level of headingLines) {
        minLevel = Math.min(minLevel, level);
      }
    });

  const delta = -1 * (minLevel - 1);

  return cells.map((cell) => {
    if (cell.cell_type === "code") {
      return cell;
    }

    return {
      ...cell,
      source: cell.source.map((line) => {
        let match = line.match(/^##*\s/);

        if (match) {
          return line.replace(
            match[0],
            "#".repeat(match[0].trim().length + delta) + " "
          );
        }

        return line;
      }),
    };
  });
}

async function readNotebookFile(file: string) {
  const filepath = path.resolve(process.cwd(), `${NOTEBOOK_FOLDER}/${file}`);
  const contents = await fs.readFile(filepath, "utf-8");
  const notebook = JSON.parse(contents) as Notebook;
  const language =
    notebook.metadata.kernelspec?.language ||
    notebook.metadata.language_info.name;

  let frontmatter = parseFrontmatterCell(notebook.cells[0]);
  let bodyCells = notebook.cells.slice(1);
  if (!frontmatter.includes("title:")) {
    // Title = the first `# Heading` of cell 1. Only that line is consumed: anything
    // else in the cell (byline, intro paragraphs) stays in the post.
    const [title, rest] = splitTitleCell(bodyCells[0]);
    // Drop the cell when the title was all it held (keeps output file numbering stable).
    bodyCells = rest.some((line) => line.trim().length > 0)
      ? [{ ...bodyCells[0], source: rest }, ...bodyCells.slice(1)]
      : bodyCells.slice(1);
    let lines = frontmatter.split("\n");
    const idx = lines.indexOf("---");
    lines.splice(idx + 1, 0, `title: ${title}`);
    frontmatter = lines.join("\n");
  }

  const extension = path.extname(file);
  const slug = file.replace(extension, "");

  const footnotes = footnoteLabels(bodyCells);
  const cells = await fixHeadingLevels(bodyCells)
    .map((cell) =>
      cell.cell_type === "code"
        ? {
            ...cell,
            metadata: {
              ...cell.metadata,
              language: cell.metadata?.vscode?.languageId || language,
            },
          }
        : cell
    )
    .reduce(
      async (acc, cell, i) =>
        (await acc) + (await convertCellToMDX(cell, slug, i, footnotes)),
      Promise.resolve("")
    );

  const source = [frontmatter, cells].join("\n\n");
  return source;
}

const parseFrontmatterCell = ({ cell_type, source }: NotebookCell) => {
  if (cell_type !== "code") {
    throw new Error("Error parsing frontmatter");
  }

  return source
    .filter((line) => line.trim().length > 0)
    .map((line, i) => {
      const res = line.trim();

      if (!res.startsWith("#")) {
        throw new Error(`Error parsing frontmatter on line ${i}`);
      }

      return res.slice(1).trim();
    })
    .join("\n");
};

const splitTitleCell = ({
  cell_type,
  source,
}: NotebookCell): [string, string[]] => {
  if (cell_type !== "markdown") {
    throw new Error("Error parsing title");
  }

  const idx = source.findIndex((line) => line.trim().length > 0);
  if (idx === -1 || !source[idx].trim().startsWith("#")) {
    throw new Error("Error parsing title: cell 1 must start with a # heading");
  }

  const title = source[idx].replace(/^\s*#+/, "").trim();
  const rest = source.slice(idx + 1);
  // Drop blank lines directly after the title.
  while (rest.length > 0 && rest[0].trim().length === 0) rest.shift();

  return [title, rest];
};

function saveDataUrl(src: string, folder: string, filename: string): string {
  mkdirSync(path.resolve(process.cwd(), folder), { recursive: true });

  try {
    console.info(`Saving base64 image: ${folder}/${filename}...`);

    writeFileSync(path.resolve(process.cwd(), folder, filename), src, {
      encoding: "base64",
    });
  } catch (err) {
    console.error("Something went wrong while saving a base64 image: ", err);
  }

  return `${folder.replace("public", "")}/${filename}`;
}

function isPath(str: string) {
  const unixPathPattern = /^(\/|~\/|\.\/)/;
  return unixPathPattern.test(str);
}

/** HTML outputs bigger than this are not inlined into the MDX (they'd bloat page props). */
const MAX_INLINE_HTML = 100_000;

const decodeHtmlEntities = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, "&");

/**
 * Rewrites `text/html` outputs:
 * - folium / branca maps (`<iframe srcdoc="...">`) are written to
 *   `public/notebooks/<slug>/output_<i>.html` and replaced by an `application/x-iframe`
 *   entry pointing at that file (rendered as a lazy <iframe> by Cell.tsx). The map's
 *   fixed pixel width is made fluid so it fits the article column.
 * - pandas DataFrame tables are kept (minus their `<style scoped>` block).
 * - anything else that's large is dropped; the text/plain fallback remains.
 */
function mapHtmlOutput(
  data: NotebookOutputData,
  metadata: Record<string, any>,
  i: string,
  slug: string
) {
  const raw = data["text/html"];
  if (!raw) return metadata;

  const html: string = Array.isArray(raw) ? raw.join("") : raw;
  const iframe = html.match(
    /^\s*<iframe srcdoc="([\s\S]*?)"\s+width="(\d+)"\s+height="(\d+)"/
  );

  if (iframe) {
    const [, srcdoc, width, height] = iframe;
    const doc = decodeHtmlEntities(srcdoc).replace(
      /(#map_[0-9a-f]+\s*\{[^}]*?)width:\s*[\d.]+px;([^}]*?)height:\s*[\d.]+px;/,
      "$1width: 100%;$2height: 100%;"
    );

    const folder = `public/notebooks/${slug}`;
    const filename = `output_${i}.html`;
    mkdirSync(path.resolve(process.cwd(), folder), { recursive: true });
    console.info(`Saving HTML output: ${folder}/${filename}...`);
    writeFileSync(path.resolve(process.cwd(), folder, filename), doc);

    delete data["text/html"];
    delete data["text/plain"];
    data["application/x-iframe"] = `${folder.replace("public", "")}/${filename}`;
    return { ...metadata, width: Number(width), height: Number(height) };
  }

  if (html.length <= MAX_INLINE_HTML && html.includes('class="dataframe"')) {
    data["text/html"] = html.replace(/<style[\s\S]*?<\/style>\s*/g, "").trim();
    return metadata;
  }

  if (html.length > MAX_INLINE_HTML) {
    delete data["text/html"];
  }

  return metadata;
}

const mapCellOutput = async (
  output: NotebookOutput,
  i: string,
  slug: string
) => {
  if (
    output.output_type === "display_data" ||
    output.output_type === "execute_result"
  ) {
    output.metadata = mapHtmlOutput(
      output.data,
      output.metadata || {},
      i,
      slug
    );
  }

  if (
    output.output_type !== "display_data" &&
    output.output_type !== "execute_result"
  ) {
    return output;
  }

  // `display(Image(...))` / matplotlib give display_data; a bare `Image(...)` as the
  // last expression of a cell gives an execute_result. Both are extracted to files.
  const { data } = output;
  const mime = (["image/png", "image/gif"] as const).find((m) => data[m]);

  if (!mime) {
    return output;
  }

  let src = data[mime]!;

  if (isBase64(src)) {
    const folder = `public/images/notebooks/${slug}`;
    const filename = `cell_output_${i}.${mime.split("/")[1]}`;

    src = saveDataUrl(src, folder, filename);
    data[mime] = src;
  }

  if (isPath(src)) {
    const { width, height } = imageSize(readFileSync(path.join("public", src)));

    output.metadata = {
      ...(output.metadata || {}),
      height,
      width,
    };
  }

  return output;
};

function getAttrIndex<T>(attributes: T[], fn: (attr: T) => boolean): number {
  return (
    attributes.reduce((acc, attr, i) => {
      if (fn(attr)) {
        acc.push(i);
      }

      return acc;
    }, [] as number[])[0] ?? -1
  );
}

const FOOTNOTE_DEFINITION = /^\[\^([^\]]+)\]:/;

/** Labels of all footnotes defined (`[^label]: ...` at line start) in the notebook's markdown cells. */
function footnoteLabels(cells: NotebookCell[]): Set<string> {
  return new Set(
    cells
      .filter(({ cell_type }) => cell_type === "markdown")
      .flatMap(({ source }) => source.join("").split("\n"))
      .map((line) => line.match(FOOTNOTE_DEFINITION)?.[1])
      .filter((label): label is string => !!label)
  );
}

/**
 * Cells are parsed one at a time, and micromark only recognises `[^label]` as a footnote
 * reference when `[^label]: ...` is defined in the same document; otherwise it's escaped
 * to the literal text `\[^label]`. So a footnote cited in several cells (but defined once)
 * gets a placeholder definition appended for the parse, which is removed again before
 * serialising. The MDX file as a whole still holds the one real definition.
 */
function withPlaceholderFootnotes(source: string, labels: Set<string>) {
  const defined = new Set(
    source
      .split("\n")
      .map((line) => line.match(FOOTNOTE_DEFINITION)?.[1])
      .filter(Boolean)
  );
  const missing = Array.from(labels).filter(
    (label) => !defined.has(label) && source.includes(`[^${label}]`)
  );
  const placeholders = missing.map((label) => `[^${label}]: placeholder`);

  return {
    source: [source, ...placeholders].join("\n\n"),
    placeholders: new Set(missing),
  };
}

function reparseMarkdown(
  rawSource: string,
  slug: string,
  nr: number,
  footnotes: Set<string> = new Set()
) {
  const { source, placeholders } = withPlaceholderFootnotes(rawSource, footnotes);
  const doc = fromMarkdown(source, {
    extensions: [math(), gfm(), mdxjs()],
    mdastExtensions: [mathFromMarkdown(), gfmFromMarkdown(), mdxFromMarkdown()],
  });

  doc.children = doc.children.filter(
    (node) =>
      !(node.type === "footnoteDefinition" && placeholders.has(node.label!))
  );

  const tree = map(doc, (node, i) => {
    // Remote images stay plain markdown images (rendered as <img>): <Image> is next/image,
    // which needs local files (or whitelisted hosts) and known dimensions.
    if (node.type === "image" && /^https?:\/\//.test(node.url)) {
      return node;
    }

    if (node.type === "image") {
      let attributes: any[] = [
        {
          type: "mdxJsxAttribute",
          name: "src",
          value: node.url,
        },
      ];

      if (node.title) {
        attributes.push({
          type: "mdxJsxAttribute",
          name: "alt",
          value: node.title,
        });
      }

      if (node.alt) {
        attributes.push({
          type: "mdxJsxAttribute",
          name: "alt",
          value: node.alt,
        });
      }

      node = {
        type: "mdxJsxFlowElement",
        name: "Image",
        attributes,
        children: [],
        position: node.position,
      };
    }

    if (node.type === "mdxJsxFlowElement" && node.name === "Image") {
      const srcIndex = getAttrIndex(
        node.attributes,
        (attr) => attr.type === "mdxJsxAttribute" && attr.name === "src"
      );

      if (srcIndex === -1) {
        return node;
      }

      const src = node.attributes[srcIndex];

      if (
        typeof src.value === "string" &&
        src.value.startsWith("data:image/png;base64")
      ) {
        const folder = `public/images/notebooks/${slug}`;
        const filename = `markdown_image_${nr}_${i}.png`;

        const imgPath = saveDataUrl(
          src.value.replace("data:image/png;base64,", ""),
          folder,
          filename
        );
        src.value = imgPath;
      }

      const widthIdx = getAttrIndex(
        node.attributes,
        (attr) => attr.type === "mdxJsxAttribute" && attr.name === "width"
      );

      const heightIdx = getAttrIndex(
        node.attributes,
        (attr) => attr.type === "mdxJsxAttribute" && attr.name === "height"
      );

      const dimensions = imageSize(readFileSync(
        path.join("public", src.value!.toString())
      ));

      const widthAttr = {
        type: "mdxJsxAttribute",
        name: "width",
        value: {
          type: "mdxJsxAttributeValueExpression",
          value: dimensions.width?.toString(),
        },
      };

      const heightAttr = {
        type: "mdxJsxAttribute",
        name: "height",
        value: {
          type: "mdxJsxAttributeValueExpression",
          value: dimensions.height?.toString(),
        },
      };

      if (widthIdx !== -1) {
        node.attributes[widthIdx] = widthAttr as any;
      } else {
        node.attributes.push(widthAttr as any);
      }

      if (heightIdx !== -1) {
        node.attributes[heightIdx] = heightAttr as any;
      } else {
        node.attributes.push(heightAttr as any);
      }
    }

    return node;
  });

  return toMarkdown(tree, {
    extensions: [mathToMarkdown(), gfmToMarkdown(), mdxToMarkdown()],
  });
}

async function convertCellToMDX(
  cell: NotebookCell,
  slug: string,
  nr: number,
  footnotes: Set<string>
) {
  let { metadata, source } = cell;

  if (
    source.length === 0 ||
    source.map((x) => x.trim()).join("").length === 0
  ) {
    return "";
  }

  if (cell.cell_type === "markdown") {
    try {
      return reparseMarkdown(source.join(""), slug, nr, footnotes) + "\n";
    } catch (err) {
      console.warn(`Error parsing markdown, reverting to naive mode: ${err}`);
      return source.join("") + "\n\n";
    }
  }

  if (cell.cell_type === "code") {
    let tag = null;

    if (source[0].trim() === "# hide") {
      tag = "hide";
    }

    if (source[0].trim() === "# fold") {
      tag = "fold";
    }

    if (tag) {
      metadata.tags = [...(metadata.tags || []), tag];
      source = source.slice(1);
    }

    if ((metadata.tags || []).includes("hide")) {
      return "";
    }

    const outputs = await Promise.all(
      mergeStreams(cell.outputs || []).map(
        async (x, i) => await mapCellOutput(x, `${nr}_${i}`, slug)
      )
    );

    return `<Cell cell={${JSON.stringify({
      ...cell,
      outputs,
      metadata,
      source,
    })}}/>\n\n`;
  }

  return "";
}

/**
 * Jupyter stores every flush of stdout/stderr as its own `stream` output (e.g. one per
 * `print` in a loop); Jupyter's UI concatenates consecutive ones. Do the same, so they
 * render as one block instead of a stack of separate outputs.
 */
function mergeStreams(outputs: NotebookOutput[]): NotebookOutput[] {
  return outputs.reduce((acc, output) => {
    const prev = acc[acc.length - 1];
    if (
      output.output_type === "stream" &&
      prev?.output_type === "stream" &&
      prev.name === output.name
    ) {
      acc[acc.length - 1] = { ...prev, text: [...prev.text, ...output.text] };
    } else {
      acc.push(output);
    }
    return acc;
  }, [] as NotebookOutput[]);
}

// Notebook / cell / output types are shared with the renderer — see src/ts/notebook.ts.

function isBase64(str: string) {
  try {
    return Buffer.from(str, "base64").toString("base64") === str;
  } catch {
    return false;
  }
}
