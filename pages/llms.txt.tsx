import type { GetServerSideProps } from "next";
import { readFiles } from "ts/files";
import { profile, SITE_URL } from "ts/profile";
import { projects } from "ts/projects";

/**
 * /llms.txt (https://llmstxt.org): a plain-Markdown summary of the site for AI assistants,
 * e.g. a recruiter asking an LLM to assess this profile. Generated from ts/profile + content.
 */
export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  const posts = (await readFiles())
    .map(({ mdx }) => mdx.frontmatter)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const p = profile;
  const body = `# ${p.name}

> ${p.jobTitle} based in ${p.location}. ${p.summary}

- Website: ${p.links.website}
- CV (PDF): ${p.links.cv}
- GitHub: ${p.links.github}
- LinkedIn: ${p.links.linkedin}
- Email: ${p.email}

Note: the LinkedIn feed on the homepage shows posts by other people that ${p.name} reposted; they are not ${p.name.split(" ")[0]}'s own work unless stated.

## Experience

${p.experience
  .map(
    (x) =>
      `### ${x.role} — ${x.org}, ${x.location} (${x.period})\n${
        "description" in x && x.description ? `${x.description}\n` : ""
      }${x.highlights.map((h) => `- ${h}`).join("\n")}`
  )
  .join("\n\n")}

## Education

${p.education.map((x) => `- **${x.degree}**, ${x.org} (${x.period}). ${x.details}`).join("\n")}

## Publications & achievements

${p.achievements.map((x) => `- **${x.title}**: ${x.description}`).join("\n")}

## Skills

${Object.entries(p.skills)
  .map(([k, v]) => `- ${k}: ${v.join(", ")}`)
  .join("\n")}
- Spoken languages: ${p.languages.join(", ")}

## Projects

${projects
  .map((x) => `- [${x.title}](${x.url}) (${x.date.year}; ${x.tags.join(", ")}): ${x.description}`)
  .join("\n")}

## Blog posts

${posts
  .map((x) => `- [${x.title}](${SITE_URL}/blog/${x.slug}) (${new Date(x.date).toISOString().slice(0, 10)}): ${x.excerpt}`)
  .join("\n")}
`;

  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate");
  res.write(body);
  res.end();

  return { props: {} };
};

export default function LlmsTxt() {
  return null;
}
