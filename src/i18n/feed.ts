import { getCollection } from "astro:content";
import { locales, type Locale } from "../consts";
import { groupPostsByTranslation, localizeCard } from "./utils";

export async function feedItems(language?: Locale) {
  const posts = await getCollection("blog");
  const versions = await getCollection("blogI18n");
  const languages = language ? [language] : locales;

  return languages
    .flatMap((locale) =>
      groupPostsByTranslation(posts, locale)
        .map((group) => ({ post: group.canonical, ...localizeCard(group, versions, locale) }))
        .filter(({ availableLocales }) => availableLocales.includes(locale))
        .map(({ post, title, description }) => ({
          title,
          pubDate: post.data.date,
          description,
          link: `/${locale}/blog/${post.id}`,
        })),
    )
    .sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime());
}
