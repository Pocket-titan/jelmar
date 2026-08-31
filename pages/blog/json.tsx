import { makeFeedServerSideProps } from "ts/feed-handler";

export const getServerSideProps = makeFeedServerSideProps("json");

export default function BlogJson() {
  return null;
}
