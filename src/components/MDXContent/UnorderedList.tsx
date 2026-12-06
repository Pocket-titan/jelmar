import styled from "styled-components";
import React, { PropsWithChildren } from "react";

// Mirrors OrderedList: markers sit inside the text column instead of hanging left of it
// (GlobalStyle resets `ul { padding: 0 }`, which pushes `outside` markers into the margin).
const Ul = styled.ul`
  list-style: disc inside;
  margin-left: 1.5em;
  margin-top: 1em;
  margin-bottom: 1em;
  padding-left: 0;

  & li::marker {
    color: var(--color-gray-700);
    transition: color 350ms ease 0s;
  }

  li:not(:last-of-type) {
    margin-bottom: 0.5em;
  }
`;

const UnorderedList = ({ children, ...props }: PropsWithChildren) => {
  return <Ul {...props}>{children}</Ul>;
};

export default UnorderedList;
