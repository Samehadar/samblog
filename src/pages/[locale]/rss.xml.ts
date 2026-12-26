import rss from "@astrojs/rss";
import { feedItems } from "../../i18n/feed";
import { SITE, locales, type Locale } from "../../consts";
import { useTranslations } from "../../i18n/utils";
import type { APIContext } from "astro";

export function getStaticPaths() {
  return locales.map((locale) => ({ params: { locale } }));
}

export async function GET(context: APIContext) {
  const locale = context.params.locale as Locale;
  const t = useTranslations(locale);

  return rss({
    title: `${SITE.author[locale]} — ${t("blog.title")}`,
    description: `${SITE.author[locale]} — ${t("rss.description")} (${locale.toUpperCase()})`,
    site: context.site!,
    items: await feedItems(locale),
    customData: `<language>${locale}</language>`,
  });
}
