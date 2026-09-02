import { useEffect, useState } from "react";
import styled from "styled-components";
import NextImage from "next/image";
import {
  FaLinkedin as LinkedInLogo,
  FaThumbsUp as ThumbsUp,
  FaRetweet as Retweet,
} from "react-icons/fa";
import { List, Title, ListItem, Avatar } from "@components/Activity";

// LinkedIn post bodies longer than this many visible characters are truncated
// with an ellipsis. The card still links out to the full post on LinkedIn.
const MAX_BODY_LENGTH = 350;

const LinkedInList = styled(List)`
  flex: 1.5;
`;

const LinkedInActivity = ({ posts }: { posts: LinkedInPost[] }) => {
  return (
    <LinkedInList>
      <Title type="small-title"> LinkedIn activity </Title>
      {posts.length > 0 ? (
        posts
          // .slice(0, 5)
          .slice(0, 2)
          .map((post) => <Post post={post} key={post.id} />)
      ) : (
        <em
          style={{
            color: "var(--color-gray-500)",
          }}
        >
          No recent activity
        </em>
      )}
    </LinkedInList>
  );
};

const MyListItem = styled(ListItem)`
  align-items: unset !important;
  flex-direction: column !important;

  color: unset;
  padding: 1rem;

  span.link {
    color: var(--color-subtle-primary);
    text-decoration: underline;
    text-underline-offset: 2px;
    transition: color 350ms ease 0s;
  }

  &:not(:last-child) {
    margin-bottom: 0.9rem;
  }
`;

const First = styled.div`
  display: flex;
  flex-direction: row;
  align-items: start;
  margin-bottom: 0.6rem;
`;

const Left = styled.div``;

const Middle = styled.div`
  flex: 1;
`;

const Who = styled.div`
  display: flex;
  flex-direction: column;
`;

const Name = styled.span`
  font-weight: 600;
`;

const Job = styled.span`
  transition: color 350ms ease 0s;
  color: var(--color-gray-700);
  font-size: 0.75rem;
`;

const When = styled.div`
  transition: color 350ms ease 0s;
  color: var(--color-gray-700);
  font-size: 0.75rem;

  display: flex;
  align-items: center;
`;

const Right = styled.div``;

const Second = styled.span`
  margin-bottom: 0.75rem;
`;

const RepostHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 0.3rem;
  margin-bottom: 0.5rem;
  font-size: 0.7rem;
  color: var(--color-gray-600);
  transition: color 350ms ease 0s;
`;

// Void elements carry no closing tag.
const VOID_TAGS = new Set(["br", "hr", "img", "wbr"]);

// Truncate an HTML fragment to at most `maxChars` of visible text, appending an
// ellipsis and closing any tags the cut left open. Entities (&nbsp; …) count as
// one char. String-based so it behaves identically on the server and client.
const truncateHtml = (html: string, maxChars: number): string => {
  let out = "";
  let count = 0;
  const openTags: string[] = [];

  for (let i = 0; i < html.length; ) {
    if (html[i] === "<") {
      const close = html.indexOf(">", i);
      if (close === -1) {
        out += html.slice(i);
        break;
      }
      const tag = html.slice(i, close + 1);
      out += tag;
      const match = /^<\s*(\/?)([a-zA-Z][a-zA-Z0-9]*)/.exec(tag);
      if (match && !tag.endsWith("/>")) {
        const name = match[2].toLowerCase();
        if (!VOID_TAGS.has(name)) {
          if (match[1]) {
            const at = openTags.lastIndexOf(name);
            if (at !== -1) openTags.splice(at, 1);
          } else {
            openTags.push(name);
          }
        }
      }
      i = close + 1;
      continue;
    }

    const nextTag = html.indexOf("<", i);
    const end = nextTag === -1 ? html.length : nextTag;
    const runStart = out.length;
    let lastSpace = -1;
    for (let j = i; j < end; j++) {
      if (count >= maxChars) {
        // Back up to the last word boundary in this text run, if there is one.
        const cut = lastSpace >= runStart ? lastSpace : out.length;
        out = out.slice(0, cut).replace(/\s+$/, "") + "…";
        for (let k = openTags.length - 1; k >= 0; k--) {
          out += `</${openTags[k]}>`;
        }
        return out;
      }
      if (html[j] === "&") {
        const semi = html.indexOf(";", j);
        if (semi !== -1 && semi - j <= 12) {
          out += html.slice(j, semi + 1);
          j = semi;
          count += 1;
          continue;
        }
      }
      out += html[j];
      count += 1;
      if (/\s/.test(html[j])) {
        lastSpace = out.length - 1;
      }
    }
    i = end;
  }

  return out;
};

const Post = ({ post, ...props }: { post: LinkedInPost }) => {
  // const postUrl = `https://www.linkedin.com/feed/update/urn:li:activity:${post.id}`;
  const postUrl = post.link;
  const { author, reposted_by } = post;

  const description = truncateHtml(
    post.description
      // Screen-reader-only spans (e.g. "hashtag" before "#tag") — drop them.
      .replaceAll(/<span[^>]*\bvisually-hidden\b[^>]*>.*?<\/span>/gs, "")
      .replaceAll("<!---->", "")
      .replaceAll(/<a([^>]*)class="app-aware-link"([^>]*)>/g, "<span>")
      .replaceAll(/<a([^>]*)>/g, "<span class='link'>")
      .replaceAll(/<\/a>/g, "</span>"),
    MAX_BODY_LENGTH
  );

  return (
    <MyListItem href={postUrl} target="_blank" {...props}>
      {reposted_by && (
        <RepostHeader>
          <Retweet />
          <span>{reposted_by.name ?? "Jelmar Gerritsen"} reposted</span>
        </RepostHeader>
      )}
      <First>
        <Left>
          <Avatar
            height={40}
            width={40}
            src={author.avatar ?? undefined}
            alt={author.name ?? ""}
          />
        </Left>
        <Middle>
          <Who>
            <Name>{author.name}</Name>
            <Job>{author.headline}</Job>
          </Who>
          <When>
            <TimeAgo date={post.date} fallback={post.time_ago} />
            <LinkedInLogo
              style={{
                marginLeft: "0.2rem",
              }}
            />
          </When>
        </Middle>
        <Right>
          <Likes likes={post.likes_count} />
        </Right>
      </First>
      <Second dangerouslySetInnerHTML={{ __html: description }} />
      <Images images={post.images || []} />
    </MyListItem>
  );
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

// Reproduces LinkedIn's compact relative timestamps: "now", "5m", "3h", "2d",
// "1w", "10mo", "1yr". Computed from an absolute date so it never goes stale.
const formatLinkedInTimeAgo = (iso: string, now: number = Date.now()): string => {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) {
    return "";
  }

  const diff = now - then;
  if (diff < MINUTE) return "now";
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}h`;
  if (diff < WEEK) return `${Math.floor(diff / DAY)}d`;

  const from = new Date(then);
  const to = new Date(now);
  let months =
    (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  if (to.getDate() < from.getDate()) {
    months -= 1;
  }

  if (months < 1) return `${Math.floor(diff / WEEK)}w`;
  if (months < 12) return `${months}mo`;
  return `${Math.floor(months / 12)}yr`;
};

// Renders the scraped `time_ago` string on the server / first paint (keeps
// hydration stable), then swaps to a live value computed from `date` on the
// client so a long gap between deploys can't leave it stale.
const TimeAgo = ({
  date,
  fallback,
}: {
  date: string | null;
  fallback: string | null;
}) => {
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    if (!date) {
      return;
    }
    const update = () => setLabel(formatLinkedInTimeAgo(date));
    update();
    const timer = setInterval(update, MINUTE);
    return () => clearInterval(timer);
  }, [date]);

  const shown = label ?? (fallback ?? "").replace(/\s*•\s*$/, "").trim();
  if (!shown) {
    return null;
  }
  return <>{shown} •</>;
};

const ImagesWrapper = styled.div<{ $nrows: number; $ncols: number }>`
  display: grid;
  grid-template-rows: repeat(${(p) => p.$nrows}, auto);
  grid-template-columns: repeat(${(p) => p.$ncols}, auto);
  height: auto;
  min-height: auto;
  max-height: 300px;
  overflow: clip;
`;

const ImageWrapper = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  max-height: 150px;
  height: 100%;
  width: 100%;
  overflow: clip;
`;

const Image = styled(NextImage)`
  object-fit: cover;
`;

const layouts: { [key: number]: (number | string)[][] } = {
  0: [],
  1: [[1, 1]],
  2: [
    [1, 1],
    [1, 2],
  ],
  3: [
    [1, 1],
    [1, 2],
    [1, 3],
  ],
  4: [
    [1, "1 / span 3"],
    [2, 1],
    [2, 2],
    [2, 3],
  ],
};

const Images = ({ images }: { images: LinkedInImage[] }) => {
  const nrows = Math.ceil(images.length / 3);
  const ncols = Math.min(images.length, 3);

  const layout = layouts[Math.min(images.length, 4)];

  return (
    <ImagesWrapper $nrows={nrows} $ncols={ncols}>
      {images.slice(0, 4).map((image, i) => (
        <ImageWrapper
          key={image.src}
          style={{
            gridRow: layout[i][0],
            gridColumn: layout[i][1],
          }}
        >
          <Image
            src={image.src}
            alt="image"
            fill
            {...(image.blurDataURL
              ? { placeholder: "blur", blurDataURL: image.blurDataURL }
              : {})}
          />
        </ImageWrapper>
      ))}
    </ImagesWrapper>
  );
};

const LikesWrapper = styled.div`
  display: flex;
  align-items: center;
  color: var(--color-gray-500);
  transition: color 350ms ease 0s;
  font-size: 0.8rem;
`;

const Likes = ({ likes }: { likes: string }) => {
  return (
    <LikesWrapper>
      <ThumbsUp
        style={{
          display: "inline",
          marginRight: "0.2rem",
          color: "var(--color-primary)",
          transition: "color 350ms ease 0s",
        }}
      />
      <span>{likes}</span>
    </LikesWrapper>
  );
};

type LinkedInAuthor = {
  name: string | null;
  headline: string | null;
  profile_url: string | null;
  avatar: string | null;
};

type LinkedInImage = { src: string; blurDataURL?: string };

type LinkedInPostBase = {
  id: string;
  link: string;
  description: string;
  likes_count: string;
  // ISO date derived from the post id; drives the rendered "time ago".
  date: string | null;
  // Scraped relative string ("10mo"), kept as a server/no-JS fallback.
  time_ago: string | null;
  // Post author — for a repost, the *original* poster.
  author: LinkedInAuthor;
  // Set when this is a repost; `null` for the site owner's own posts.
  reposted_by: { name: string | null; profile_url: string | null } | null;
};

// Shape of a post as stored in linkedin_posts.json.
type RawLinkedInPost = LinkedInPostBase & { images: string[] };

// Shape after getStaticProps resolves each image's blur-up placeholder.
type LinkedInPost = LinkedInPostBase & { images: LinkedInImage[] };

export type { LinkedInPost, RawLinkedInPost, LinkedInAuthor, LinkedInImage };

export default LinkedInActivity;
