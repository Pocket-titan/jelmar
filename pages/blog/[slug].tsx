import type {
  InferGetStaticPropsType,
  GetStaticProps,
  GetStaticPaths,
} from "next";
import ArticleLayout from "layouts/ArticleLayout";
import { readFile, readFiles } from "ts/files";
import MDXContent from "components/MDXContent";
import { DARK_COLORS, LIGHT_COLORS } from "@ts/theme";
import SEO from "@components/SEO";
import { profile, SITE_URL } from "@ts/profile";

type Params = {
  slug: string;
};

const Post = ({
  mdx,
  headings,
}: InferGetStaticPropsType<typeof getStaticProps>) => {
  return (
    <>
      <SEO
        title={mdx.frontmatter?.title}
        description={mdx.frontmatter?.excerpt}
        darkColor={DARK_COLORS.background}
        lightColor={LIGHT_COLORS.background}
        ogImage={mdx.frontmatter?.image}
        type="article"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: mdx.frontmatter?.title,
          description: mdx.frontmatter?.excerpt,
          datePublished: mdx.frontmatter?.date,
          url: `${SITE_URL}/blog/${mdx.frontmatter?.slug}`,
          ...(mdx.frontmatter?.image && { image: SITE_URL + mdx.frontmatter.image.src }),
          author: { "@type": "Person", name: profile.name, url: SITE_URL },
        }}
      />
      <ArticleLayout headings={headings} frontmatter={mdx.frontmatter}>
        <MDXContent {...mdx} />
      </ArticleLayout>
    </>
  );
};

export const getStaticProps = (async (context) => {
  const { slug } = context.params!;
  const { mdx, headings } = await readFile(slug);

  return { props: { mdx, headings } };
}) satisfies GetStaticProps<any, Params>;

export const getStaticPaths = (async (context) => {
  const files = await readFiles();

  const paths = files.map(({ mdx }) => ({
    params: { slug: mdx.frontmatter.slug },
  }));

  return {
    paths,
    fallback: false,
  };
}) satisfies GetStaticPaths;

export default Post;
