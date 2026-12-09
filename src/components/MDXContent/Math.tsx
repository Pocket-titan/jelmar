import styled from "styled-components";
import type { PropsWithChildren } from "react";
import type { MathMLElements } from "@michijs/htmltype";
import { stringifyChildren } from "ts/utils";
//@ts-expect-error
import temml from "temml/dist/temml.cjs";

declare global {
  namespace JSX {
    interface IntrinsicElements {
      math: React.DetailedHTMLProps<
        React.HTMLAttributes<MathMLElement>,
        MathMLElement
      > &
        MathMLElements["math"];
    }
  }
}

const Wrapper = styled.span<{ $inline?: boolean }>`
  display: ${({ $inline }) => ($inline ? "inline" : "block")};
  margin-top: ${({ $inline }) => ($inline ? "0" : "1em")};
  margin-bottom: ${({ $inline }) => ($inline ? "0" : "1em")};

  /* A display equation wider than the column (e.g. on a phone) scrolls on its own instead of
     widening the whole page. The padding (taken out of the margin) keeps tall glyphs such as sum
     limits from being clipped, since overflow-x: auto also clips vertically. */
  ${({ $inline }) =>
    !$inline &&
    `
    max-width: 100%;
    overflow-x: auto;
    overflow-y: hidden;
    padding: 0.25em 0;
    margin-top: 0.75em;
    margin-bottom: 0.75em;
  `}
`;

const Math = ({
  inline = false,
  children,
}: PropsWithChildren<{ inline?: boolean }>) => {
  return (
    <Wrapper
      $inline={inline}
      className="math-wrapper"
      dangerouslySetInnerHTML={{
        __html: temml.renderToString(stringifyChildren(children), {
          displayMode: !inline,
        }),
      }}
    />
  );
};

export default Math;
