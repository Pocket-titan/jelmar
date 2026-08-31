import { makeFeedServerSideProps } from "ts/feed-handler";

export const getServerSideProps = makeFeedServerSideProps("rss");

export default function Rss() {
  return null;
}
