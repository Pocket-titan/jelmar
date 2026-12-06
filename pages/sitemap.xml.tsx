import type { GetServerSideProps } from "next";
import { readFiles } from "ts/files";
import { SITE_URL } from "ts/profile";

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  const posts = (await readFiles()).map(({ mdx }) => mdx.frontmatter);

  const urls = [
    { loc: "/" },
    { loc: "/projects" },
    { loc: "/blog" },
    { loc: "/cv.pdf" },
    { loc: "/llms.txt" },
    ...posts.map((post) => ({
      loc: `/blog/${post.slug}`,
      lastmod: new Date(post.date).toISOString().slice(0, 10),
    })),
  ];

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    ({ loc, lastmod }: { loc: string; lastmod?: string }) =>
      `  <url><loc>${SITE_URL}${loc}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`
  )
  .join("\n")}
</urlset>
`;

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate");
  res.write(body);
  res.end();

  return { props: {} };
};

export default function Sitemap() {
  return null;
}
