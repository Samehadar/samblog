import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const listPath =
  process.env.SAMBLOG_CONFIDENTIAL_NAMES ||
  join(homedir(), ".config", "samblog", "confidential-names.txt");

const MAX_BYTES = 8 * 1024 * 1024;
const SKIP_DIRS = new Set(["node_modules", ".git", ".astro"]);
const WORD = "[\\p{L}\\p{N}]";
const quiet = process.env.CI === "true";
const MARKUP = new RegExp(
  [
    /<\/?(?<tag>[A-Za-z][\w.:-]*)(?=[\s/>])(?:[^<>"']|"[^"]*"|'[^']*')*>/,
    /(?<space>&nbsp;|&#160;|\u00a0|\{\s*(?:"\s+"|'\s+')\s*\})/,
    /&shy;|&#173;|&#8203;|\u00ad|\u200b/,
    /\[(?=[^\[\]]*\]\()|\]\((?:[^()\n]|\([^()\n]*\))*\)/,
    /[*~`]|(?<![\p{L}\p{N}_])_+|_+(?![\p{L}\p{N}_])/,
  ]
    .map((part) => part.source)
    .join("|"),
  "gu"
);
// The base64 of an embedded file is not text, and a short pattern matches it by chance.
const EMBEDDED = /(;base64,)[A-Za-z0-9+/]{64,}={0,2}/g;
const INLINE_TAGS = new Set(
  "a abbr b bdi bdo cite code data del dfn em font i ins kbd mark q s samp small span strong sub sup time tspan u var wbr".split(" ")
);

const requested = process.argv.slice(2);
const targets = (requested.length ? requested : ["."]).map((target) => resolve(root, target));
const missing = targets.filter((target) => !stat(target));

if (missing.length) {
  console.error(
    `check-confidential-names: ${quiet ? `${missing.length} target(s) do not exist` : `no such file or directory: ${missing.join(", ")}`}`
  );
  process.exit(2);
}

if (!existsSync(listPath)) {
  console.warn(
    `check-confidential-names: SKIPPED, no list at ${listPath}. This is not a pass: see "Confidential names" in AGENTS.md.`
  );
  process.exit(0);
}

function stat(file) {
  try {
    return lstatSync(file);
  } catch {
    return null;
  }
}

function compile(line, lineNo) {
  try {
    if (line.startsWith("re:")) return new RegExp(line.slice(3), "gimu");
    const prefix = line.endsWith("*");
    const body = (prefix ? line.slice(0, -1) : line)
      .trim()
      .split(/\s+/)
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("[\\s\\-_.]*");
    return new RegExp(`(?<!${WORD})${body}${prefix ? "" : `(?!${WORD})`}`, "giu");
  } catch (error) {
    console.error(`check-confidential-names: line ${lineNo} of the list is not a valid pattern${quiet ? "" : ` (${error.message})`}`);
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
      if (!SKIP_DIRS.has(entry.name)) yield* walk(join(dir, entry.name));
    } else if (entry.isFile()) {
      yield join(dir, entry.name);
    }
  }
}

// Git's own variables, set inside hooks, would override the -C directory.
const gitEnv = { ...process.env };
delete gitEnv.GIT_DIR;
delete gitEnv.GIT_WORK_TREE;

function git(dir, args) {
  return execFileSync("git", ["-C", dir, ...args], {
    env: gitEnv,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "ignore"],
  });
}

function isIgnored(dir) {
  try {
    git(dir, ["check-ignore", "-q", dir]);
    return true;
  } catch {
    return false;
  }
}

function gitFiles(dir) {
  if (isIgnored(dir)) return null;
  try {
    return git(dir, ["ls-files", "-co", "--exclude-standard", "-z"])
      .split("\0")
      .filter(Boolean)
      .map((name) => join(dir, name));
  } catch {
    return null;
  }
}

function filesOf(target) {
  if (!stat(target).isDirectory()) return [target];
  const listed = gitFiles(target);
  if (!listed) return [...walk(target)];
  const dist = join(root, "dist");
  if (target === root && stat(dist)?.isDirectory()) listed.push(...walk(dist));
  return listed;
}

const hits = [];
let scanned = 0;

function matches(text, rule) {
  rule.pattern.lastIndex = 0;
  return rule.pattern.test(text);
}

function withoutMarkup(text) {
  const shifts = [[0, 0]];
  let plain = "";
  let last = 0;
  for (const match of text.matchAll(MARKUP)) {
    const { tag, space } = match.groups;
    const blockTag = tag && !INLINE_TAGS.has(tag.toLowerCase());
    plain += text.slice(last, match.index) + (space || blockTag ? " " : "");
    last = match.index + match[0].length;
    shifts.push([plain.length, last]);
  }
  plain += text.slice(last);
  const original = (index) => {
    const [from, to] = shifts.findLast(([start]) => start <= index);
    return to + index - from;
  };
  return { plain, original };
}

function matchedLines(text) {
  const rawLines = text.split("\n");
  const { plain, original } = withoutMarkup(text);
  const lineAt = (index) => text.slice(0, index).split("\n").length;
  return rules.map((rule) => {
    const lines = new Set();
    rawLines.forEach((line, index) => {
      if (matches(line, rule)) lines.add(index + 1);
    });
    for (const match of text.matchAll(rule.pattern)) lines.add(lineAt(match.index));
    for (const match of plain.matchAll(rule.pattern)) lines.add(lineAt(original(match.index)));
    return { rule, lines: [...lines].sort((a, b) => a - b) };
  });
}

for (const file of new Set(targets.flatMap(filesOf))) {
  const info = stat(file);
  if (!info?.isFile()) continue;
  const shown = relative(root, file);
  const named = rules.filter((rule) => matches(shown, rule));
  for (const rule of named) {
    hits.push({ where: quiet ? "a file or directory name matched" : `${shown} (file name)`, rule });
  }
  if (info.size > MAX_BYTES) continue;
  const bytes = readFileSync(file);
  if (bytes.subarray(0, 8192).includes(0)) continue;
  scanned += 1;
  const label = quiet && named.length ? "a file whose name matched" : shown;
  for (const { rule, lines } of matchedLines(bytes.toString("utf8").replace(EMBEDDED, "$1"))) {
    for (const line of lines) hits.push({ where: `${label}:${line}`, rule });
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
