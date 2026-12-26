import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { toString } from "mdast-util-to-string";

const WORDS_PER_MINUTE = 200;

const countWords = (text) => text.split(/\s+/).filter(Boolean).length;

// Articles assembled from HTML fragments (`import part from "./x.html?raw"`) keep most of their text outside the Markdown tree.
// Only relative imports are read: aliased or root-relative paths cannot be resolved here and are left out of the count.
function importedHtmlText(tree, file) {
  let text = "";
  for (const node of tree.children) {
    if (node.type !== "mdxjsEsm") continue;
    for (const [, specifier] of node.value.matchAll(/from\s+["'](\.[^"']+\.html)\?raw["']/g)) {
      const html = readFileSync(resolve(dirname(file.path), specifier), "utf8");
      text += ` ${html
        .replace(/<(style|script|svg)\b[\s\S]*?<\/\1>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&[a-z0-9#]+;/gi, " ")}`;
    }
  }
  return text;
}

export default function remarkReadingTime() {
  return function (tree, file) {
    const prose = toString({ type: "root", children: tree.children.filter((node) => node.type !== "mdxjsEsm") });
    const words = countWords(prose) + countWords(importedHtmlText(tree, file));
    file.data.astro.frontmatter.readingTime = Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
  };
}
