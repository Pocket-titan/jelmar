/**
 * Shared Jupyter notebook schema.
 *
 * Producer: `scripts/convert_notebooks.ts` parses `.ipynb` files and serializes every
 *   code cell into a `<Cell cell={...} />` tag inside the generated MDX.
 * Consumer: `src/components/MDXContent/Notebook/Cell.tsx` renders that serialized cell.
 *
 * Both ends used to declare their own near-identical copies of these types; keeping
 * the shape here stops them from drifting.
 */

/** Per-cell metadata from nbformat, plus the fields conversion injects. */
export type NotebookCellMetadata = {
  /** Injected by convert_notebooks.ts: `metadata.vscode.languageId` or the kernel language. */
  language?: string;
  /** nbformat cell tags, plus our own `hide` / `fold` markers (taken from the first source line). */
  tags?: string[];
  [key: string]: any;
};

export type NotebookOutputData = {
  "text/plain"?: string[];
  /**
   * Base64 PNG in the raw notebook; convert_notebooks.ts rewrites it to an
   * `/images/notebooks/<slug>/...` path (and records the dimensions on `metadata`).
   */
  "image/png"?: string;
  /** Same treatment as `image/png` (e.g. an animation shown with `IPython.display.Image`). */
  "image/gif"?: string;
  /**
   * Pandas DataFrame tables only (convert_notebooks.ts strips their `<style>` block);
   * other large HTML outputs are dropped at conversion time.
   */
  "text/html"?: string;
  /**
   * Not a Jupyter mime type: convert_notebooks.ts extracts folium/branca map outputs to
   * `/notebooks/<slug>/output_*.html` and stores that path here (width/height on `metadata`).
   */
  "application/x-iframe"?: string;
  [mimeType: string]: any;
};

export type ExecuteResultOutput = {
  output_type: "execute_result";
  data: NotebookOutputData;
  metadata: Record<string, any>;
  execution_count: number | null;
};

export type DisplayDataOutput = {
  output_type: "display_data";
  data: NotebookOutputData;
  /** convert_notebooks.ts fills in `width` / `height` here for extracted images. */
  metadata: Record<string, any>;
};

export type StreamOutput = {
  output_type: "stream";
  name: "stdout" | "stderr";
  text: string[];
};

export type ErrorOutput = {
  output_type: "error";
  ename: string;
  evalue: string;
  traceback: string[];
};

export type NotebookOutput =
  | ExecuteResultOutput
  | DisplayDataOutput
  | StreamOutput
  | ErrorOutput;

export type NotebookCodeCell = {
  cell_type: "code";
  execution_count: number | null;
  metadata: NotebookCellMetadata;
  outputs: NotebookOutput[];
  source: string[];
};

export type NotebookMarkdownCell = {
  cell_type: "markdown";
  metadata: NotebookCellMetadata;
  source: string[];
};

export type NotebookCell = NotebookCodeCell | NotebookMarkdownCell;

export type NotebookMetadata = {
  kernelspec?: {
    display_name: string;
    language: string;
    name: string;
  };
  language_info: {
    codemirror_mode?: {
      name: string;
      version: number;
    };
    file_extension: string;
    mimetype: string;
    name: string;
    nbconvert_exporter: string;
    pygments_lexer: string;
    version: string;
  };
};

/** Top-level `.ipynb` JSON document. */
export type Notebook = {
  cells: NotebookCell[];
  metadata: NotebookMetadata;
  nbformat: number;
  nbformat_minor: number;
};
