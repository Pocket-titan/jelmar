import { makeFeedServerSideProps } from "ts/feed-handler";

export const getServerSideProps = makeFeedServerSideProps("atom");

export default function BlogAtom() {
  return null;
}
