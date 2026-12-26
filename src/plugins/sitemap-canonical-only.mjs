import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Runs after @astrojs/sitemap and keeps only pages that are their own canonical and are not marked noindex.
export default function sitemapCanonicalOnly() {
  return {
    name: "sitemap-canonical-only",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const maps = (await readdir(root)).filter((name) => /^sitemap-\d+\.xml$/.test(name));
        for (const name of maps) {
          const xml = await readFile(join(root, name), "utf8");
          let kept = xml;
          let removed = 0;
          for (const entry of xml.match(/<url>[\s\S]*?<\/url>/g) ?? []) {
            const loc = entry.match(/<loc>([^<]+)<\/loc>/)?.[1];
            if (!loc) continue;
            const page = join(root, decodeURIComponent(new URL(loc).pathname), "index.html");
            const html = await readFile(page, "utf8").catch(() => "");
            const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
            const noindex = /<meta name="robots" content="[^"]*noindex/.test(html);
            if (noindex || (canonical && canonical !== loc)) {
              kept = kept.replace(entry, "");
              removed += 1;
            }
          }
          await writeFile(join(root, name), kept);
          logger.info(`${name}: removed ${removed} non-canonical or noindex URLs`);
        }
      },
    },
  };
}
