import styled from "styled-components";
import React, { PropsWithChildren } from "react";

// GFM tables in MDX. Without this they render with browser defaults (centred headers,
// no spacing, no margin between them and the surrounding paragraphs).
const Wrapper = styled.div`
  overflow-x: auto;
  margin: 1.25em 0;
`;

const StyledTable = styled.table`
  border-collapse: collapse;
  font-size: 0.95em;
  line-height: 1.5;

  th,
  td {
    text-align: left;
    vertical-align: top;
    padding: 0.5em 1em;
  }

  th:first-child,
  td:first-child {
    padding-left: 0;
    white-space: nowrap;
  }

  thead th {
    font-weight: 600;
    border-bottom: 1.5px solid var(--color-gray-500);
  }

  tbody tr:not(:last-child) td {
    border-bottom: 1px solid var(--color-gray-300);
  }
`;

const Table = ({ children, ...props }: PropsWithChildren) => (
  <Wrapper>
    <StyledTable {...props}>{children}</StyledTable>
  </Wrapper>
);

export default Table;
