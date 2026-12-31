import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("check-confidential-names.mjs", import.meta.url));
const temp = realpathSync(mkdtempSync(join(tmpdir(), "names-test-")));
after(() => rmSync(temp, { recursive: true, force: true }));

const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => key !== "CI" && !key.startsWith("GIT_")));
Object.assign(env, { HOME: temp, XDG_CONFIG_HOME: temp, GIT_CONFIG_NOSYSTEM: "1", GIT_CEILING_DIRECTORIES: temp });

function put(name, text) {
  const file = join(temp, name);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  return file;
}

const list = put("list.txt", "# made up\nzzalpha zzbeta\nzzgamma*\nzzdelta\nre:zzeps\\d+\n");
const noList = join(temp, "no-list.txt");

function run(targets, { listPath = list, quiet = false, program = script } = {}) {
  const result = spawnSync(process.execPath, [program, ...targets], {
    env: { ...env, SAMBLOG_CONFIDENTIAL_NAMES: listPath, ...(quiet && { CI: "true" }) },
    encoding: "utf8",
  });
  return { code: result.status, out: result.stdout + result.stderr };
}

// "file:line" or "file (file name)" plus the line of the list, sorted
function hits(out) {
  return [...out.matchAll(/^ {2}(.+?) {2}← {2}list line (\d+)/gm)]
    .map(([, where, rule]) => `${where.replace(/^.*\//, "")} #${rule}`)
    .sort();
}

const split = {
  "cue.vtt": ["WEBVTT\n\n00:01.000 --> 00:02.000\nsay zzalpha\nzzbeta now\n", 4],
  "crlf.vtt": ["x\r\nzzalpha\r\nzzbeta\r\n", 2],
  "bold.mdx": ["one\n\nzzalpha **zzbeta**\n", 3],
  "underscore.mdx": ["zzalpha _zzbeta_\n", 1],
  "underscores.mdx": ["one\nzzalpha __zzbeta__\n", 2],
  "strong.html": ["<p>zzalpha <strong>zzbeta</strong></p>\n", 1],
  "minified.html": ["<p>zzalpha <b title='x>y'>zzbeta</b></p><p>Next</p>\n", 1],
  "broken-tag.html": ["<a\n href='q'\n>x</a>\nzz<span\n class='x'>alpha</span> zzbeta\n", 4],
  "after-broken-tag.html": ["<i\n>x</i>\n<i\n>y</i>\nzzalpha <em>zzbeta</em>\n", 5],
  "nbsp.html": ["zzalpha&nbsp;zzbeta\n", 1],
  "numeric.html": ["zzalpha&#160;zz&shy;be&#8203;ta\n", 1],
  "characters.txt": ["zzalpha\u00a0zz\u00adbe\u200bta\n", 1],
  "expression.mdx": ['one\nzzalpha{" "}\n<b>zzbeta</b>\n', 2],
  "quoted-expression.mdx": ["zzalpha{' '}zzbeta\n", 1],
  "link.mdx": ["a\nzzalpha [zzbeta](https://example.test/a_(b))\n", 2],
};

for (const [name, [text, line]] of Object.entries(split)) {
  test(`finds a split name: ${name}`, () => {
    const { code, out } = run([put(`split/${name}`, text)]);
    assert.equal(code, 1, out);
    assert.deepEqual(hits(out), [`${name}:${line} #2`]);
  });
}

test("single-word, prefix and re: rules, every matching line", () => {
  const file = put("many.txt", "zzdelta zzdelta\nzzgammaray\nzzeps42\n<b>zzdel</b>ta\nzzdelta\n");
  const { code, out } = run([file]);
  assert.equal(code, 1, out);
  assert.match(out, /5 match\(es\)/);
  assert.deepEqual(hits(out), ["many.txt:1 #4", "many.txt:2 #3", "many.txt:3 #5", "many.txt:4 #4", "many.txt:5 #4"]);
});

test("no match inside a longer word", () => {
  const file = put("inside.txt", "xzzdelta zzdeltax xzzgamma xzzalpha zzbeta zzalpha zzbetax zz_delta\n");
  const { code, out } = run([file]);
  assert.equal(code, 0, out);
  assert.match(out, /clean, 1 text files/);
});

test("the base64 of an embedded file is not searched", () => {
  const payload = `${"Qk1G".repeat(20)}/zzgammaAb+zzdelta/${"Zm9v".repeat(20)}`;
  const file = put("embedded.html", `<img src="data:image/png;base64,${payload}==">\n{"cover":"data:image\\/png;base64,${payload}"}\n`);
  const { code, out } = run([file]);
  assert.equal(code, 0, out);
  assert.match(out, /clean, 1 text files/);
});

test("a name next to an embedded file, or in a short base64 value, is still found", () => {
  const payload = "Qk1G".repeat(20);
  const file = put(
    "embedded-name.html",
    `<img alt="zzdelta" src="data:image/png;base64,${payload}"> zzgammaray\ndata:text/plain;base64,zzdelta\n${payload}/zzdelta/${payload}\n`
  );
  const { code, out } = run([file]);
  assert.equal(code, 1, out);
  assert.deepEqual(hits(out), [
    "embedded-name.html:1 #3",
    "embedded-name.html:1 #4",
    "embedded-name.html:2 #4",
    "embedded-name.html:3 #4",
  ]);
});

test("a file-name match, normal and quiet", () => {
  const file = put("zzdelta-dir/inner-secretpart.txt", "zzdelta\n");
  const normal = run([file]);
  assert.equal(normal.code, 1);
  assert.deepEqual(hits(normal.out), ["inner-secretpart.txt (file name) #4", "inner-secretpart.txt:1 #4"]);
  const quiet = run([file], { quiet: true });
  assert.equal(quiet.code, 1);
  assert.match(quiet.out, /a file or directory name matched/);
  assert.doesNotMatch(quiet.out, /zzdelta|inner|secretpart|names-test/);
});

test("an invalid re: rule in quiet mode", () => {
  const bad = put("bad.txt", "re:zzsecret(\n");
  const { code, out } = run([put("any.txt", "x\n")], { listPath: bad, quiet: true });
  assert.equal(code, 2);
  assert.match(out, /line 1 of the list/);
  assert.doesNotMatch(out, /zzsecret/);
});

test("a missing target, with and without a list", () => {
  for (const listPath of [list, noList]) {
    const normal = run([join(temp, "zzmissing")], { listPath });
    assert.equal(normal.code, 2, normal.out);
    assert.match(normal.out, /zzmissing/);
    const quiet = run([join(temp, "zzmissing")], { listPath, quiet: true });
    assert.equal(quiet.code, 2, quiet.out);
    assert.match(quiet.out, /1 target\(s\)/);
    assert.doesNotMatch(quiet.out, /zzmissing/);
  }
});

test("no list", () => {
  const { code, out } = run([], { listPath: noList });
  assert.equal(code, 0);
  assert.match(out, /SKIPPED/);
});

test("a repository: ignored files and dist/", () => {
  const repo = join(temp, "repo");
  const program = join(repo, "scripts", "check-confidential-names.mjs");
  mkdirSync(dirname(program), { recursive: true });
  copyFileSync(script, program);
  execFileSync("git", ["init", "-q", repo], { env });
  put("repo/.gitignore", "private.txt\ndist/\n");
  const ignored = put("repo/private.txt", "zzdelta\n");
  put("repo/dist/page.html", "zzdelta\n");
  put("repo/.hidden/tracked.txt", "zzdelta\n");
  put("repo/untracked.txt", "zzdelta\n");
  execFileSync("git", ["-C", repo, "add", ".hidden"], { env });

  const whole = run([], { program });
  assert.deepEqual(hits(whole.out), ["page.html:1 #4", "tracked.txt:1 #4", "untracked.txt:1 #4"], whole.out);
  assert.deepEqual(hits(run([ignored], { program }).out), ["private.txt:1 #4"]);
  assert.deepEqual(hits(run(["dist"], { program }).out), ["page.html:1 #4"]);
  assert.deepEqual(hits(run(["untracked.txt"], { program }).out), ["untracked.txt:1 #4"]);
});

test("a directory outside a repository is walked, without the skipped folders", () => {
  for (const name of [".dot", "node_modules", ".git", ".astro"]) put(`plain/${name}/x.txt`, "zzdelta\n");
  const { out } = run([join(temp, "plain")]);
  assert.match(out, /1 match\(es\)/);
  assert.match(out, /\.dot\/x\.txt:1/);
});
