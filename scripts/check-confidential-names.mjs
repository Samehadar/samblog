import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const listPath =
  process.env.SAMBLOG_CONFIDENTIAL_NAMES ||
  join(homedir(), ".config", "samblog", "confidential-names.txt");

const TEXT = new Set([
  ".astro", ".css", ".csv", ".htm", ".html", ".js", ".json", ".md", ".mdx", ".mjs",
  ".svg", ".toml", ".ts", ".tsx", ".txt", ".vtt", ".vue", ".webmanifest", ".xml",
  ".yaml", ".yml",
]);
const SKIP_DIRS = new Set(["node_modules"]);
const KEEP_DOT_DIRS = new Set([".github"]);
const WORD = "[\\p{L}\\p{N}]";
const quiet = process.env.CI === "true";

if (!existsSync(listPath)) {
  console.warn(
    `check-confidential-names: SKIPPED, no list at ${listPath}. This is not a pass: see "Confidential names" in AGENTS.md.`
  );
  process.exit(0);
}

function compile(line, lineNo) {
  try {
    if (line.startsWith("re:")) return new RegExp(line.slice(3), "giu");
    const prefix = line.endsWith("*");
    const body = (prefix ? line.slice(0, -1) : line)
      .trim()
      .split(/\s+/)
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("[\\s\\-_.]*");
    return new RegExp(`(?<!${WORD})${body}${prefix ? "" : `(?!${WORD})`}`, "giu");
  } catch (error) {
    console.error(`check-confidential-names: line ${lineNo} of the list is not a valid pattern (${error.message})`);
    process.exit(2);
  }
}

const rules = readFileSync(listPath, "utf8")
  .split(/\r?\n/)
  .map((raw, index) => ({ raw: raw.trim(), lineNo: index + 1 }))
  .filter(({ raw }) => raw && !raw.startsWith("#"))
  .map(({ raw, lineNo }) => ({ lineNo, raw, pattern: compile(raw, lineNo) }));

if (rules.length === 0) {
  console.warn(`check-confidential-names: SKIPPED, the list at ${listPath} is empty.`);
  process.exit(0);
}

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      const hidden = entry.name.startsWith(".") && !KEEP_DOT_DIRS.has(entry.name);
      if (!hidden && !SKIP_DIRS.has(entry.name)) yield* walk(join(dir, entry.name));
    } else if (entry.isFile()) {
      yield join(dir, entry.name);
    }
  }
}

const requested = process.argv.slice(2);
const targets = (requested.length ? requested : ["."])
  .map((target) => resolve(root, target))
  .filter((target) => existsSync(target));

const hits = [];
let scanned = 0;

function test(text, where) {
  for (const rule of rules) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(text)) hits.push({ where, rule });
  }
}

for (const target of targets) {
  const files = statSync(target).isDirectory() ? walk(target) : [target];
  for (const file of files) {
    const shown = relative(root, file);
    test(shown, `${quiet ? `${dirname(shown)}/…` : shown} (file name)`);
    if (!TEXT.has(extname(file).toLowerCase())) continue;
    scanned += 1;
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, index) => test(line, `${shown}:${index + 1}`));
  }
}

if (hits.length) {
  console.error(`check-confidential-names: ${hits.length} match(es) with the confidential list:`);
  for (const { where, rule } of hits) {
    console.error(`  ${where}  ←  list line ${rule.lineNo}${quiet ? "" : ` (${rule.raw})`}`);
  }
  console.error('Remove or generalise the name. See "Confidential names" in AGENTS.md.');
  process.exit(1);
}

console.log(
  `check-confidential-names: clean, ${scanned} text files in ${targets.map((t) => relative(root, t) || "the repository").join(", ")} against ${rules.length} patterns.`
);
