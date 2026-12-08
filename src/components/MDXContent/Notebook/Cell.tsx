import styled from "styled-components";
import { GrReturn } from "react-icons/gr";
import Code from "../Code";
import Collapsed from "@components/Collapsed";
import { BREAKPOINTS } from "@ts/theme";
import { isBase64 } from "@ts/utils";
import type {
  NotebookCodeCell,
  NotebookOutput,
  ExecuteResultOutput,
  DisplayDataOutput,
  StreamOutput,
  ErrorOutput,
} from "@ts/notebook";
import {
  ComponentProps,
  DetailedHTMLProps,
  HTMLAttributes,
  useRef,
} from "react";

const CellWrapper = styled.div<{ $margin: string }>`
  .code-wrapper {
    margin: ${(props) => props.$margin};
  }

  &:first-child .code-wrapper {
    margin-top: 0 !important;
  }

  &:not(:last-child) {
    margin-bottom: 1.25em;
  }
`;

const MARGIN_BETWEEN_INPUT_AND_OUTPUT = "0.5em";

/**
 * A `# fold` cell (tagged by convert_notebooks.ts): the code sits in a <Collapsed>,
 * the outputs stay visible. The panel takes over the code block's outer margins.
 */
const Folded = styled.div`
  .code-wrapper {
    margin: 0 !important;
  }

  & > div {
    margin: 0.75em 0 ${MARGIN_BETWEEN_INPUT_AND_OUTPUT};
  }
`;

const Cell = ({
  cell: { source, metadata, outputs },
}: {
  cell: NotebookCodeCell;
}) => {
  return (
    <CellWrapper
      $margin={
        outputs.length === 0
          ? "0.75em 0"
          : `0.75em 0 ${MARGIN_BETWEEN_INPUT_AND_OUTPUT}`
      }
    >
      {(metadata?.tags || []).includes("fold") ? (
        <Folded>
          <Collapsed info={`Show code (${source.length} lines)`}>
            <Code language={metadata.language} dedent={false}>
              {source.join("")}
            </Code>
          </Collapsed>
        </Folded>
      ) : (
        <Code language={(metadata || {}).language} dedent={false}>
          {source.join("")}
        </Code>
      )}
      {outputs.length > 0 && <Outputs outputs={outputs} />}
    </CellWrapper>
  );
};

const OutputsWrapper = styled.div`
  .code-wrapper {
    margin-top: 0px;
    margin-bottom: 0px;
  }

  margin-top: ${MARGIN_BETWEEN_INPUT_AND_OUTPUT};
  margin-bottom: 0.75em;
`;

const OutputWrapper = styled.div`
  display: flex;
  flex-direction: row;

  .editor-wrapper {
    --padding-y: 0.5em;
    --scroll-pad: calc(0.5em - 2px);
    padding: 0.5em 0.75em 2px;
    background: var(--color-muted);
    min-height: unset !important;
  }

  margin-top: ${MARGIN_BETWEEN_INPUT_AND_OUTPUT};
`;

const Return = styled(GrReturn)`
  font-size: 1.25rem;
  color: var(--color-subtle-primary);
  transition: color 350ms ease 0s;
  transform: scaleX(-1);
  margin-right: 0.5em;
  flex-shrink: 0;

  @media ${BREAKPOINTS.smAndSmaller} {
    margin-right: 0.1em;
  }

  @media ${BREAKPOINTS.xsAndSmaller} {
    display: none;
  }
`;

const ImageWrapper = styled.div`
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
`;

const StyledImage = styled.img`
  border-radius: 4px;
`;

const Image = ({
  width,
  height,
  ...props
}: {
  width: number;
  height: number;
} & ComponentProps<typeof StyledImage>) => {
  const aspectRatio = width / height;

  const style = {
    ...(aspectRatio > 1 ? { maxHeight: 325 } : {}),
    ...(aspectRatio < 1 ? { maxHeight: 475 } : {}),
  };

  return <StyledImage style={style} {...props} />;
};

const Text = styled(Code)`
  flex: 1;
  min-width: 0;
  font-size: 0.75rem;

  .editor-wrapper {
    font-size: 0.75rem;
    -webkit-text-size-adjust: none;
    text-size-adjust: none;
  }
`;

const FrameWrapper = styled.figure`
  flex: 1;
  min-width: 0;
  margin: 0;

  iframe {
    display: block;
    width: 100%;
    border: 1px solid var(--color-muted);
    border-radius: 4px;
    background: var(--color-muted);
  }

  figcaption {
    margin-top: 0.25em;
    font-size: 0.75rem;
    text-align: right;
  }

  a {
    color: var(--color-gray-700);
  }
`;

const Frame = ({ src, height }: { src: string; height?: number }) => (
  <FrameWrapper>
    <iframe
      src={src}
      height={Math.min(height || 400, 500)}
      loading="lazy"
      title="Interactive map"
    />
    <figcaption>
      <a href={src} target="_blank" rel="noreferrer">
        Open full screen ↗
      </a>
    </figcaption>
  </FrameWrapper>
);

const TableWrapper = styled.div`
  flex: 0 1 auto; /* shrink-wrap narrow tables; wide ones scroll */
  min-width: 0;
  overflow-x: auto;
  font-family: var(--font-monospace), monospace;
  font-size: 0.75rem;
  background: var(--color-muted);
  border-radius: 4px;
  padding: 0.5em 0.75em;

  table {
    border: none;
    border-collapse: collapse;
    white-space: nowrap;
  }

  th,
  td {
    border: none;
    padding: 0.25em 0.75em;
    text-align: right;
    max-width: 24em;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  thead th {
    border-bottom: 1px solid var(--color-gray-300);
  }

  tbody th {
    color: var(--color-gray-700);
  }

  tbody tr:nth-child(even) {
    background: var(--color-muted-contrast);
  }
`;

/** Rich output (map / table / image) of an execute_result or display_data, if any. */
const richOutput = (
  data: ExecuteResultOutput["data"],
  metadata: Record<string, any> = {}
) => {
  if (data["application/x-iframe"]) {
    return <Frame src={data["application/x-iframe"]} height={metadata.height} />;
  }

  if (data["text/html"]) {
    return (
      <TableWrapper
        className="notebook-table"
        dangerouslySetInnerHTML={{ __html: data["text/html"] }}
      />
    );
  }

  const mime = (["image/png", "image/gif"] as const).find((m) => data[m]);
  if (mime) {
    const src = data[mime]!;
    return (
      <ImageWrapper>
        <Image
          src={isBase64(src) ? `data:${mime};base64,${src}` : src}
          width={metadata.width}
          height={metadata.height}
          loading="lazy"
        />
      </ImageWrapper>
    );
  }

  return null;
};

const Outputs = ({ outputs }: { outputs: NotebookOutput[] }) => (
  <OutputsWrapper>
    {outputs.map((x, i) => {
      let Component: any;

      switch (x.output_type) {
        case "execute_result": {
          const { data, metadata } = x as ExecuteResultOutput;

          if (data && (Component = richOutput(data, metadata))) {
            break;
          }

          if (!data || !data["text/plain"]) {
            Component = null;
            break;
          }

          Component = (
            <Text language="text" wrapLines={false}>
              {data["text/plain"].join("")}
            </Text>
          );
          break;
        }
        case "display_data": {
          const { data, metadata } = x as DisplayDataOutput;

          if (data && (Component = richOutput(data, metadata))) {
            break;
          }

          Component = null;
          console.warn("Unsupported display data", data);
          break;
        }
        case "stream": {
          const { name, text } = x as StreamOutput;

          Component = (
            <Text language="text" wrapLines={false}>
              {text.join("")}
            </Text>
          );
          break;
        }
        case "error": {
          const { ename, evalue, traceback } = x as ErrorOutput;
        }
        default: {
          Component = null;
        }
      }

      if (Component) {
        return (
          <OutputWrapper key={`${x.output_type}_${i}`}>
            <Return
              style={{
                visibility: i > 0 ? "hidden" : "visible",
              }}
            />
            {Component}
          </OutputWrapper>
        );
      }
    })}
  </OutputsWrapper>
);

export default Cell;
