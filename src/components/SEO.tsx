import React from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { useConfig } from "./ConfigProvider";
import { DARK_COLORS, LIGHT_COLORS } from "@ts/theme";
import { SITE_URL, SITE_NAME, SITE_DESCRIPTION } from "@ts/profile";

const SEO = ({
  title,
  seoTitle,
  description,
  ogImage,
  type = "website",
  jsonLd,
  darkColor = DARK_COLORS.background,
  lightColor = LIGHT_COLORS.background,
}: {
  title?: string;
  seoTitle?: string;
  description?: string;
  ogImage?: {
    src: string;
    width?: number;
    height?: number;
  };
  type?: string;
  /** schema.org structured data, rendered as `<script type="application/ld+json">`. */
  jsonLd?: object;
  darkColor?: string;
  lightColor?: string;
}) => {
  const { colorMode } = useConfig();
  const { asPath } = useRouter();
  const color = colorMode === "dark" ? darkColor : lightColor;

  const pageTitle = seoTitle || (title ? `${title} | Jelmar` : SITE_NAME);
  const metaTagDescription = description || SITE_DESCRIPTION;
  const canonical = SITE_URL + (asPath.split(/[?#]/)[0].replace(/\/$/, "") || "/");
  const image = SITE_URL + (ogImage?.src || "/images/og-default.png");

  return (
    <Head>
      <title>{pageTitle}</title>
      <meta key="description" name="description" content={metaTagDescription} />
      <meta key="author" name="author" content="Jelmar Gerritsen" />
      <link key="canonical" rel="canonical" href={canonical} />
      <meta key="theme-color" name="theme-color" content={color} />
      <meta key="og:site_name" property="og:site_name" content="Jelmar Gerritsen" />
      <meta key="og:url" property="og:url" content={canonical} />
      <meta key="og:title" property="og:title" content={pageTitle} />
      <meta key="og:description" property="og:description" content={metaTagDescription} />
      <meta key="og:image" property="og:image" content={image} />
      <meta property="og:image:width" content={`${ogImage?.width || 1280}`} />
      <meta property="og:image:height" content={`${ogImage?.height || 675}`} />
      <meta key="og:type" property="og:type" content={type} />
      <meta key="twitter:card" name="twitter:card" content="summary_large_image" />
      {jsonLd && (
        <script
          key="json-ld"
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      )}
    </Head>
  );
};

export default SEO;
