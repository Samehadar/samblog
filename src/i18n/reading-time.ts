import { render, type CollectionEntry } from "astro:content";

export async function readingTimeOf(
  entry: CollectionEntry<"blog"> | CollectionEntry<"blogI18n">,
): Promise<number | undefined> {
  const { remarkPluginFrontmatter } = await render(entry);
  const minutes = remarkPluginFrontmatter.readingTime;
  return typeof minutes === "number" ? minutes : undefined;
}
