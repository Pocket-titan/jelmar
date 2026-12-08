import { useState, type HTMLAttributes, type PropsWithChildren } from "react";
import styled from "styled-components";
import { stringifyChildren } from "ts/utils";
import { FaCopy } from "react-icons/fa";
import { Tooltip } from "react-tooltip";
import { useEditor } from "ts/hooks";
import { syntaxColors } from "./highlighting";
import { BREAKPOINTS, TRANSITION_DURATION } from "ts/theme";
import { languages } from "./languages";
import { FaArrowRightLong } from "react-icons/fa6";
import dedent from "dedent";

// Dedent also does something if the input is already dedented, which is not what we want.
// https://github.com/dmnd/dedent/issues/20
//
// Note this ignores the first line on purpose: hand-written MDX like
//   <Code>
//     {`first line
//     second line`}
//   </Code>
// has an unindented first line and a JSX-indented rest. The catch is that `def f():\n    body`
// looks exactly the same, so text that is already exact (notebook cells, markdown fences) should
// pass `dedent={false}`.
function customDedent(str: string) {
  const lines = str.split("\n");

  let start = lines[0] && lines[0].length > 0 ? 1 : 0;

  const minIndent = lines
    .slice(start)
    .filter((x) => x.length > 0)
    .map((x) => x.match(/^\s*/)?.[0].length ?? 0)
    .reduce((a, b) => Math.min(a, b), Infinity);

  if (minIndent > 0) {
    return dedent(str);
  }

  return str;
}

const Code = ({
  language = "markdown",
  hasCopyButton = false,
  wrapLines = false,
  oldFilename,
  filename,
  value,
  oldValue,
  dedent: shouldDedent = true,
  children,
  ...props
}: PropsWithChildren<
  {
    value?: string;
    language?: string;
    oldFilename?: string;
    filename?: string;
    hasCopyButton?: boolean;
    wrapLines?: boolean;
    oldValue?: string;
    /** Strip JSX indentation (see customDedent). Pass `false` for text that is already exact. */
    dedent?: boolean;
  } & HTMLAttributes<HTMLPreElement>
>) => {
  const maybeDedent = (str: string) => (shouldDedent ? customDedent(str) : str);
  const currentValue = maybeDedent(
    value || stringifyChildren(children).trim()
  );
  // console.log(stringifyChildren(children).trim());
  const isMergeEditor = oldValue !== undefined;
  const name = findName(language) || language;
  const prefix = findPrefix(name);
  const { ref, view } = useEditor(
    {
      value: currentValue,
      oldValue: isMergeEditor ? maybeDedent(oldValue) : undefined,
    },
    [languages[name], syntaxColors].filter((x) => !!x),
    wrapLines
  );

  // Precompute height to prevent layout shift. This will be wrong when the lines  wrap, but it's
  // better than nothing.
  const fontSize = 12.8;
  const paddingY = 13;
  const lineHeight = 1.5;
  const paddingBottom = 9; // --scroll-pad + wrapper padding-bottom, see EditorWrapper
  const minHeight =
    paddingY +
    paddingBottom +
    fontSize * currentValue.split("\n").length * lineHeight;

  return (
    <pre {...props}>
      <CodeWrapper className="code-wrapper">
        <Floating>
          {hasCopyButton && (
            <CopyButton
              id={(
                currentValue.slice(0, 10) + currentValue.slice(-10)
              ).replaceAll(/\s/g, "")}
              onClick={() => {
                navigator.permissions
                  .query({ name: "clipboard-write" as any })
                  .then((result) => {
                    if (
                      result.state === "granted" ||
                      result.state === "prompt"
                    ) {
                      navigator.clipboard.writeText(currentValue);
                    }
                  });
              }}
            />
          )}
          <CodeLanguage className="code-language">{prefix}</CodeLanguage>
        </Floating>
        <FilenameContainer>
          {oldFilename && (
            <>
              <FilenameWrapper
                className="to-hide"
                style={{ justifyContent: "flex-end" }}
              >
                <Filename title={oldFilename}>{oldFilename}</Filename>
              </FilenameWrapper>
              <div className="to-hide" style={{ flexShrink: 0 }}>
                <ArrowRight />
              </div>
            </>
          )}
          <FilenameWrapper
            style={{ justifyContent: oldFilename ? "flex-start" : "center" }}
          >
            <Filename title={filename}>{filename}</Filename>
          </FilenameWrapper>
        </FilenameContainer>

        <EditorWrapper
          className="editor-wrapper"
          style={{
            minHeight: isMergeEditor ? "unset" : minHeight,
            paddingLeft: isMergeEditor ? "4px" : "var(--padding-left)",
            paddingTop: filename
              ? "calc(var(--padding-y) + 1em + 10px)"
              : "var(--padding-y)",
          }}
          ref={(x) => (ref.current = x as any)}
        >
          {/* Plain-text fallback so the code is in the server-rendered HTML (crawlers, AI tools,
              no-JS readers). Replaced by the CodeMirror view once it mounts on the client. */}
          {!view && (
            <code className="ssr-code" style={{ whiteSpace: wrapLines ? "pre-wrap" : "pre" }}>
              {currentValue}
            </code>
          )}
        </EditorWrapper>
      </CodeWrapper>
    </pre>
  );
};

const ArrowRight = styled(FaArrowRightLong)`
  font-family: sans-serif !important;
  font-weight: 400;
  color: var(--color-gray-600);
  font-size: 0.875rem;

  margin-left: auto;
  margin-right: auto;
  flex: 1;
`;

const Filename = styled.span`
  font-family: sans-serif !important;
  font-weight: 400;
  color: var(--color-gray-600);
  font-size: 0.875rem;

  overflow: hidden;
  text-overflow: ellipsis;
`;

const FilenameWrapper = styled.div`
  flex: 1;
  display: flex;
  overflow: hidden;
`;

const FilenameContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;

  position: absolute;
  top: 0px;
  left: 0px;
  width: 100%;
  padding: 10px 16px;

  @media ${BREAKPOINTS.smAndSmaller} {
    .to-hide {
      display: none;
    }

    ${FilenameWrapper} {
      justify-content: center !important;
    }
  }
`;

const CodeLanguage = styled.div`
  transition: color ${TRANSITION_DURATION}ms ease 0s,
    opacity ${TRANSITION_DURATION}ms;
  color: var(--color-gray-300);

  font-size: 1rem;
  padding: 10px 8px 0px;
  text-transform: uppercase;
  font-weight: 600 !important;
  opacity: 1;

  font-family: var(--font-ibm-plex-mono), monospace !important;

  @media ${(p) => p.theme.breakpoints.mobile} {
    opacity: 0;
  }
`;

const CodeWrapper = styled.div`
  position: relative;
  margin-top: 0.75em;
  margin-bottom: 0.75em;

  *:not(${Filename}):not(${CodeLanguage}) {
    font-family: var(--font-monospace), monospace !important;
    font-weight: 450 !important;
  }

  pre:last-child & {
    margin-bottom: 0px;
  }
`;

const Floating = styled.div`
  position: absolute;
  right: 5px;
  top: 0px;

  display: flex;
  flex-direction: row;
  gap: 4px;

  margin-right: 4px;
`;

const CopyButtonWrapper = styled.button`
  transition: color ${TRANSITION_DURATION}ms ease 0s,
    opacity ${TRANSITION_DURATION}ms,
    background ${TRANSITION_DURATION}ms ease 0s;
  color: var(--color-gray-400);
  /* background: color-mix(in srgb, var(--color-code-base) 80%, var(--color-gray-400) 20%); */
  background: transparent;

  margin-top: 10px;
  padding: 6px 6px;
  border-radius: 4px;
  border: none;

  display: flex;
  align-items: center;
  justify-content: center;

  &:hover {
    color: var(--color-gray-600) !important;
    /* background: color-mix(in srgb, var(--color-code-base) 80%, var(--color-gray-600) 20%); */
  }

  z-index: 999;
  cursor: pointer;

  @media ${(p) => p.theme.breakpoints.mobile} {
    opacity: 0;
  }
`;

const CopyIcon = styled(FaCopy)`
  font-size: 1rem;
`;

const CopyButton = ({
  id,
  ...props
}: { id: string } & HTMLAttributes<HTMLButtonElement>) => {
  const [content, setContent] = useState("Copy code");

  return (
    <CopyButtonWrapper
      {...props}
      data-tooltip-id={id}
      onClick={(event) => {
        setContent("Copied!");
        props.onClick?.(event);
      }}
    >
      <CopyIcon />
      <Tooltip
        id={id}
        content={content}
        style={{
          background:
            "color-mix(in srgb, var(--color-gray-500) 20%, var(--color-muted) 80%)",
          color: "var(--color-gray-900)",
          fontSize: 14,
        }}
        afterHide={() => setContent("Copy code")}
      />
    </CopyButtonWrapper>
  );
};

const EditorWrapper = styled.div`
  --padding-y: 13px;
  --padding-left: 16px;
  /* Bottom padding lives mostly *inside* the scroller, so a horizontal scrollbar sits
     close to the bottom edge instead of floating above a full --padding-y gap. */
  --scroll-pad: 6px;

  color: var(--color-code-mono-1);
  background: var(--color-code-base);
  transition: background ${TRANSITION_DURATION}ms ease 0s,
    color ${TRANSITION_DURATION}ms ease 0s;

  padding: var(--padding-y) 16px 3px var(--padding-left);
  border-radius: 5px;
  font-size: 0.8rem;
  -webkit-text-size-adjust: none;
  text-size-adjust: none;

  * {
    line-height: 1.5 !important;
  }

  .ssr-code {
    display: block;
    overflow-x: auto;
    font-size: inherit;
    background: none;
    padding: 0 0 var(--scroll-pad);
  }

  .cm-scroller {
    padding-bottom: var(--scroll-pad);
  }

  /* CodeMirror mounts before React removes the fallback; never show both. */
  &:has(.cm-editor) .ssr-code {
    display: none;
  }

  div.cm-line {
    padding-left: 0px !important;
  }

  div.cm-content {
    padding-top: 0px !important;
    padding-bottom: 0px !important;
  }

  /* Syntax colors */
  .tok-keyword,
  .tok-definitionKeyword {
    color: var(--color-code-hue-3);
  }

  .tok-function,
  .tok-definition.tok-function {
    color: var(--color-code-hue-2);
  }

  .tok-typeName {
    color: var(--color-code-hue-6-2);
    font-style: italic;
  }

  .tok-propertyName {
    color: var(--color-code-hue-6);
  }

  .tok-literal {
    color: var(--color-code-hue-4);
  }

  .tok-number {
    color: var(--color-code-hue-1);
  }

  .tok-null {
    color: var(--color-code-hue-5);
  }

  .tok-comment {
    color: var(--color-code-mono-3);
  }

  .tok-punctuation {
    color: var(--color-code-mono-2);
  }

  .tok-className {
    color: var(--color-code-hue-6-2);
  }

  .tok-bool {
    color: var(--color-code-hue-5);
  }

  /* Python roles (see pythonRoles.ts) */
  .tok-parameter,
  .tok-keywordArgument {
    color: var(--color-code-hue-5);
    font-style: italic;
  }

  /* Needs the extra specificity + !important to beat CodeWrapper's blanket 450 weight. */
  .cm-content .cm-line .tok-self {
    font-weight: 700 !important;
  }

  /* New */
  .tok-tagName {
    color: var(--color-code-hue-5);
  }

  /* Gutter (only for line numbers) */
  div.cm-gutters {
    transition: background ${TRANSITION_DURATION}ms ease 0s,
      border ${TRANSITION_DURATION}ms ease 0s,
      color ${TRANSITION_DURATION}ms ease 0s;
    --bg: var(--color-code-base);
    color: var(--color-code-mono-3);
    background: var(--bg);
    border-right: 1px solid var(--bg);
    padding-right: 7px;
  }

  /* Lines */
  span.line-number-hidden {
    transition: color ${TRANSITION_DURATION}ms ease 0s;
    color: var(--color-code-mono-3);
  }

  .cm-changedLine {
    transition: background ${TRANSITION_DURATION}ms ease 0s;
    background: var(--color-code-diff-changed-line) !important;
  }

  .cm-changedText {
    --color: var(--color-code-diff-changed-text);
    transition: background ${TRANSITION_DURATION}ms ease 0s;
    background: linear-gradient(var(--color), var(--color)) bottom/100% 2px
      no-repeat !important;
  }

  .cm-deletedChunk {
    transition: background ${TRANSITION_DURATION}ms ease 0s,
      color ${TRANSITION_DURATION}ms ease 0s;
    background: var(--color-code-diff-deleted-line) !important;
    color: var(--color-code-mono-2) !important;
  }
`;

const nameMap = {
  jsx: ["react-jsx", "jsx"],
  tsx: ["react-tsx", "tsx"],
  typescript: ["typescript", "ts"],
  javascript: ["javascript", "js"],
  julia: ["julia", "jl"],
  python: ["python", "py"],
  rust: ["rust", "rs"],
  bash: ["shell", "bash", "sh"],
  markdown: ["markdown", "md"],
  css: ["css"],
  cpp: ["c++", "cpp"],
  latex: ["latex", "tex"],
  fortran: ["fortran", "f90"],
};

const findName = (name: string) => {
  for (const [key, value] of Object.entries(nameMap)) {
    if (value.includes(name)) {
      return key;
    }
  }

  return false;
};

const prefixMap = {
  jsx: "jsx",
  tsx: "tsx",
  typescript: "ts",
  javascript: "js",
  python: "py",
  rust: "rs",
  bash: "sh",
  markdown: "md",
  css: "css",
  cpp: "cpp",
  latex: "tex",
  julia: "jl",
  fortran: "f90",
};

const findPrefix = (name: string) => {
  if (name in prefixMap) {
    return prefixMap[name as keyof typeof prefixMap];
  }

  return null;
};

export default Code;
