import path from "path";
import fs from "fs/promises";
import { writeFileSync, mkdirSync } from "fs";
import { fileURLToPath } from "url";
import * as cheerio from 'cheerio';
import { chromium } from "playwright";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LINKEDIN_FOLDER = "linkedin";

async function main() {
  process.chdir(path.resolve(__dirname, "..", LINKEDIN_FOLDER));

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto(`file://${path.resolve(__dirname, "..", LINKEDIN_FOLDER, "linkedin.html")}`, { waitUntil: "load" });
  await page.waitForSelector('.feed-shared-update-v2');

  const _posts = await page.$$eval('.feed-shared-update-v2', nodes => {
    return nodes
      .filter(node => node.textContent?.trim().length)
      .map(node => {
        const query = (sel: string) => node.querySelector(sel);
        const queryText = (sel: string) => node.querySelector(sel)?.textContent?.trim() ?? null;

        const text = queryText('.update-components-text');
        const time = queryText('span.visually-hidden');
        // const link = query('a.app-aware-link')?.getAttribute('href') ?? null;

        const link = `https://www.linkedin.com/feed/update/${node.getAttribute("data-urn")}`;
        const id = (node.getAttribute("data-urn") || "").replace("urn:li:activity:", "");

        const profile_description =
          node
            .querySelector(".update-components-actor__description span[aria-hidden='true']")
            ?.textContent?.trim() ?? null;

        const avatarImg =
          node.querySelector(".update-components-actor__image img");

        const profile_link = node.querySelector("a.update-components-actor__image")?.getAttribute("href") ?? null;
        // const profile_picture = avatarImg && getComputedStyle(avatarImg).backgroundImage.replace(/url\("(.*)"\)/, "$1") || null;
        const profile_picture = avatarImg?.getAttribute("data-sf-original-src") || avatarImg && getComputedStyle(avatarImg).backgroundImage.replace(/url\("(.*)"\)/, "$1") || null;

        const likes_count = (node.querySelector("span.social-details-social-counts__social-proof-fallback-number")?.textContent || node.querySelector("span.social-details-social-counts__reactions-count")?.textContent || "-1").trim()

        // @ts-ignore
        let images = node.querySelectorAll("img.update-components-image__image").values().toArray().map(img => img.getAttribute("data-sf-original-src")).filter(src => !!src) as string[];

        const description = node.querySelector(".update-components-text")?.innerHTML;

        const time_ago =
          node
            .querySelector(".update-components-actor__sub-description span[aria-hidden='true']")
            ?.textContent
            ?.replace("Edited •", "")
            ?.trim() ?? null;

        const full_name =
          node
            .querySelector(".update-components-actor__title span[aria-hidden='true']")
            ?.textContent
            ?.replace("• You", "")
            ?.trim() ?? null;

        return {
          post: {
            id,
            text,
            description,
            link,
            time_ago,
            likes_count,
            images,
          },
          bio: {
            full_name,
            profile_description,
            profile_picture,
            profile_link,
          },
        };
      });
  });

  let posts = _posts.map(({ post }) => post);
  let bio = _posts[0]?.bio || null;
  let json = JSON.stringify({ bio, posts }, null, 2);

  console.log(`posts`, posts)

  await fs.writeFile(path.resolve(__dirname, "..", LINKEDIN_FOLDER, "linkedin_posts.json"), json);
  await browser.close();
}

main();