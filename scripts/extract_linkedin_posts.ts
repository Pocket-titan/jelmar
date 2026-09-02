import path from "path";
import fs from "fs/promises";
import { createHash } from "crypto";
import { fileURLToPath } from "url";
import { chromium } from "playwright";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LINKEDIN_FOLDER = "linkedin";
const IMAGE_DIR = path.resolve(__dirname, "..", "public", "images", "linkedin");
// Public URL prefix that the landing page references (see LinkedInActivity.tsx).
const IMAGE_URL_PREFIX = "/images/linkedin";

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

// One <img> as scraped: `sf` is LinkedIn's real (signed, expiring) URL kept in a
// `data-sf-original-src` attr by the page-saver; `src` is whatever the saved
// file inlined — sometimes a real `data:` image, sometimes a placeholder SVG.
type RawImg = { sf: string | null; src: string | null };

type RawPerson = {
  name: string | null;
  headline: string | null;
  profile_url: string | null;
  avatar: RawImg;
};

type RawPost = {
  id: string;
  link: string;
  text: string | null;
  description: string | undefined;
  time_ago_raw: string | null;
  likes_count: string;
  images: RawImg[];
  author: RawPerson;
  reposted_by: { name: string | null; profile_url: string | null } | null;
};

type Person = {
  name: string | null;
  headline: string | null;
  profile_url: string | null;
  avatar: string | null;
};

type Post = {
  id: string;
  link: string;
  date: string | null;
  time_ago: string | null;
  text: string | null;
  description: string;
  likes_count: string;
  images: string[];
  author: Person;
  reposted_by: { name: string | null; profile_url: string | null } | null;
};

const isUsableSrc = (s: string | null | undefined): s is string => {
  if (!s) return false;
  if (s.startsWith("data:image/svg")) return false;
  if (s.startsWith("data:")) return s.startsWith("data:image/");
  return /^https?:\/\//.test(s);
};

/**
 * Download one image (remote URL or data: URI) into `destDir/<name>.<ext>` and
 * return the public URL path, or `null` if it could not be fetched.
 *
 * LinkedIn's `media.licdn.com` URLs are signed and expire after a few weeks, so
 * the bytes have to be pulled while the saved `linkedin.html` is still fresh —
 * that is why we persist them locally instead of hot-linking.
 */
async function saveImage(
  src: string,
  destDir: string,
  name: string,
  urlPrefix: string
): Promise<string | null> {
  try {
    let buf: Buffer;
    let ext: string;

    if (src.startsWith("data:")) {
      const match = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(src);
      if (!match) {
        return null;
      }
      ext = EXT_BY_TYPE[match[1].toLowerCase()] ?? "bin";
      buf = match[2]
        ? Buffer.from(match[3], "base64")
        : Buffer.from(decodeURIComponent(match[3]));
    } else {
      const res = await fetch(src);
      if (!res.ok) {
        console.warn(`  ! ${res.status} ${res.statusText} for ${src.slice(0, 100)}`);
        return null;
      }
      const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      ext =
        EXT_BY_TYPE[type] ??
        (path.extname(new URL(src).pathname).slice(1).toLowerCase() || "jpg");
      buf = Buffer.from(await res.arrayBuffer());
    }

    await fs.mkdir(destDir, { recursive: true });
    await fs.writeFile(path.join(destDir, `${name}.${ext}`), buf);
    return `${urlPrefix}/${name}.${ext}`;
  } catch (err) {
    console.warn(
      `  ! failed to download ${src.slice(0, 100)}:`,
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

/** Try each candidate src in order; return the first that downloads. */
async function saveFirst(
  candidates: (string | null)[],
  destDir: string,
  name: string,
  urlPrefix: string
): Promise<string | null> {
  for (const candidate of candidates) {
    if (!isUsableSrc(candidate)) {
      continue;
    }
    const saved = await saveImage(candidate, destDir, name, urlPrefix);
    if (saved) {
      return saved;
    }
  }
  return null;
}

/**
 * LinkedIn activity ids are Snowflake-like: the high 41 bits are the creation
 * time in ms since the epoch. Deriving the date here means the rendered
 * "time ago" never drifts, unlike the scraped "10mo" string. For a plain repost
 * the node keeps the *original* post's id, so this stays the date LinkedIn shows.
 */
function dateFromId(id: string): string | null {
  try {
    const ms = Number(BigInt(id) >> BigInt(22));
    if (!Number.isFinite(ms) || ms <= 0) {
      return null;
    }
    return new Date(ms).toISOString();
  } catch {
    return null;
  }
}

// "3mo • Edited •" -> "3mo"; the bullet + LinkedIn icon are added back in the UI.
function cleanTimeAgo(raw: string | null): string | null {
  if (!raw) {
    return null;
  }
  const token = raw.split("•")[0].replace(/\s+/g, " ").trim();
  return token || null;
}

const stripQuery = (url: string | null | undefined) => (url ? url.split("?")[0] : null);

async function main() {
  process.chdir(path.resolve(__dirname, "..", LINKEDIN_FOLDER));

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto(`file://${path.resolve(__dirname, "..", LINKEDIN_FOLDER, "linkedin.html")}`, { waitUntil: "load" });
  await page.waitForSelector('.feed-shared-update-v2');

  const raw: RawPost[] = await page.$$eval('.feed-shared-update-v2', nodes => {
    const clean = (s: string | null | undefined) =>
      s ? s.replace(/\s+/g, " ").trim() : null;
    const text = (el: Element | null | undefined) => clean(el?.textContent);

    // Only top-level updates — a quote-repost can nest another .feed-shared-update-v2.
    return nodes
      .filter(node => (node.textContent?.trim().length ?? 0) > 0)
      .filter(node => !node.parentElement?.closest('.feed-shared-update-v2'))
      .map(node => {
        const urn = node.getAttribute("data-urn") ?? "";
        const id = urn.replace("urn:li:activity:", "");
        const link = `https://www.linkedin.com/feed/update/${urn}`;

        const img = (el: Element | null): { sf: string | null; src: string | null } => ({
          sf: el?.getAttribute("data-sf-original-src") ?? null,
          src: el?.getAttribute("src") ?? null,
        });

        // --- author (for a repost this is the *original* poster) ---
        const nameEl =
          node.querySelector(".update-components-actor__title span[dir='ltr']") ||
          node.querySelector(".update-components-actor__title");
        const name = text(nameEl)?.replace(/\s*•\s*You\s*$/i, "").trim() ?? null;

        const headline = text(node.querySelector(".update-components-actor__description"));

        const profile_url =
          node.querySelector("a.update-components-actor__meta-link")?.getAttribute("href") ??
          node.querySelector("a.update-components-actor__image")?.getAttribute("href") ??
          null;

        const avatar = img(node.querySelector(".update-components-actor__avatar img"));

        // --- repost header ("<name> reposted this") ---
        const header = node.querySelector(".update-components-header__text-view");
        const isRepost = /reposted/i.test(header?.textContent ?? "");
        const repostLink = header?.querySelector("a");
        const reposted_by = isRepost
          ? {
              name: text(repostLink) ?? text(header)?.replace(/\s*reposted this.*$/i, "").trim() ?? null,
              profile_url: repostLink?.getAttribute("href") ?? null,
            }
          : null;

        // --- post body ---
        const time_ago_raw = text(
          node.querySelector(".update-components-actor__sub-description")
        );
        const bodyText = text(node.querySelector(".update-components-text"));
        const description = node.querySelector(".update-components-text")?.innerHTML;

        const likes_count = (
          node.querySelector("span.social-details-social-counts__social-proof-fallback-number")?.textContent ||
          node.querySelector("span.social-details-social-counts__reactions-count")?.textContent ||
          "-1"
        ).trim();

        const images = Array.from(
          node.querySelectorAll("img.update-components-image__image")
        ).map(img);

        return {
          id,
          link,
          text: bodyText,
          description,
          time_ago_raw,
          likes_count,
          images,
          author: { name, headline, profile_url, avatar },
          reposted_by,
        };
      });
  });

  await browser.close();

  // Rebuild the local image cache from scratch — the JSON below is fully
  // regenerated too, so there is nothing to preserve.
  await fs.rm(IMAGE_DIR, { recursive: true, force: true });
  await fs.mkdir(IMAGE_DIR, { recursive: true });

  // Avatars are shared across posts (every own post = the same photo), so
  // download each distinct one once, keyed by its real URL.
  const avatarCache = new Map<string, string | null>();
  const resolveAvatar = async (raw: RawImg): Promise<string | null> => {
    const key = stripQuery(raw.sf) ?? (raw.src && !raw.src.startsWith("data:") ? raw.src : null);
    if (!key) {
      // Only an inlined data: image to go on — store it per-hash.
      if (!isUsableSrc(raw.src)) return null;
      const hash = createHash("sha1").update(raw.src).digest("hex").slice(0, 16);
      if (!avatarCache.has(hash)) {
        avatarCache.set(
          hash,
          await saveFirst([raw.src], path.join(IMAGE_DIR, "avatars"), hash, `${IMAGE_URL_PREFIX}/avatars`)
        );
      }
      return avatarCache.get(hash) ?? null;
    }
    const hash = createHash("sha1").update(key).digest("hex").slice(0, 16);
    if (!avatarCache.has(hash)) {
      avatarCache.set(
        hash,
        await saveFirst(
          [raw.sf, raw.src],
          path.join(IMAGE_DIR, "avatars"),
          hash,
          `${IMAGE_URL_PREFIX}/avatars`
        )
      );
    }
    return avatarCache.get(hash) ?? null;
  };

  const posts: Post[] = [];
  for (const r of raw) {
    const images: string[] = [];
    for (let i = 0; i < r.images.length; i++) {
      const saved = await saveFirst(
        [r.images[i].sf, r.images[i].src],
        path.join(IMAGE_DIR, r.id),
        String(i),
        `${IMAGE_URL_PREFIX}/${r.id}`
      );
      if (saved) {
        images.push(saved);
      } else {
        console.warn(`  ! dropped image ${i} of post ${r.id}`);
      }
    }

    posts.push({
      id: r.id,
      link: r.link,
      date: dateFromId(r.id),
      time_ago: cleanTimeAgo(r.time_ago_raw),
      text: r.text,
      description: r.description ?? "",
      likes_count: r.likes_count,
      images,
      author: {
        name: r.author.name,
        headline: r.author.headline,
        profile_url: stripQuery(r.author.profile_url),
        avatar: await resolveAvatar(r.author.avatar),
      },
      reposted_by: r.reposted_by
        ? {
            name: r.reposted_by.name,
            profile_url: stripQuery(r.reposted_by.profile_url),
          }
        : null,
    });
  }

  const json = JSON.stringify({ posts }, null, 2);
  await fs.writeFile(path.resolve(__dirname, "..", LINKEDIN_FOLDER, "linkedin_posts.json"), json);

  console.log(
    `Wrote ${posts.length} posts (${posts.filter(p => p.reposted_by).length} reposts), ` +
      `${posts.reduce((n, p) => n + p.images.length, 0)} images, ${avatarCache.size} avatars.`
  );
}

main();
