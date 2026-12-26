import rss from "@astrojs/rss";
import { feedItems } from "../i18n/feed";
import { SITE } from "../consts";
import type { APIContext } from "astro";

export async function GET(context: APIContext) {
  return rss({
    title: `${SITE.author.en} — Blog`,
    description: `${SITE.author.en} — personal blog`,
    site: context.site!,
    items: await feedItems(),
  });
}
