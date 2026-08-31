import type { GetServerSideProps } from "next";
import { readFiles } from "ts/files";
import { generateFeed } from "ts/utils";

export type FeedKind = "rss" | "atom" | "json";

const CONTENT_TYPE: Record<FeedKind, string> = {
  rss: "application/rss+xml; charset=utf-8",
  atom: "application/atom+xml; charset=utf-8",
  json: "application/feed+json; charset=utf-8",
};

/**
 * Shared implementation for the feed routes. Every `pages/{rss,atom,json}.tsx` and
 * `pages/blog/{rss,atom,json}.tsx` file is just `export const getServerSideProps =
 * makeFeedServerSideProps("<kind>")` plus a `() => null` default export.
 *
 * The response is streamed directly from `getServerSideProps`; the page component
 * never renders.
 */
export function makeFeedServerSideProps(kind: FeedKind): GetServerSideProps {
  return async ({ res }) => {
    const posts = (await readFiles())
      .map(({ mdx }) => mdx.frontmatter)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const body = (await generateFeed(posts, kind)) ?? "";

    res.setHeader("Content-Type", CONTENT_TYPE[kind]);
    res.write(body);
    res.end();

    return { props: {} };
  };
}
