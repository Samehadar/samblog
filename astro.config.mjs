// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import vue from "@astrojs/vue";
import { unified } from "@astrojs/markdown-remark";
import remarkReadingTime from "./src/plugins/remark-reading-time.mjs";
import sitemapCanonicalOnly from "./src/plugins/sitemap-canonical-only.mjs";
import rehypeInternalTrailingSlash from "./src/plugins/rehype-internal-trailing-slash.mjs";
import rehypeTalkTimecodes from "./src/plugins/rehype-talk-timecodes.mjs";

const locales = ["ru", "en", "pl"];

export default defineConfig({
  site: "https://lyutarevich.com",
  compressHTML: true,
  i18n: {
    defaultLocale: "en",
    locales,
    routing: "manual",
  },
  markdown: {
    processor: unified({
      remarkPlugins: [remarkReadingTime],
      rehypePlugins: [[rehypeInternalTrailingSlash, { locales }], rehypeTalkTimecodes],
    }),
    shikiConfig: {
      themes: {
        light: "github-light",
        dark: "github-dark",
      },
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
  integrations: [mdx(), sitemap(), vue(), sitemapCanonicalOnly()],
});
