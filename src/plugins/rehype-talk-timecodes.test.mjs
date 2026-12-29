import assert from "node:assert/strict";
import { test } from "node:test";
import rehypeTalkTimecodes from "./rehype-talk-timecodes.mjs";

const text = (value) => ({ type: "text", value });
const el = (tagName, ...children) => ({ type: "element", tagName, properties: {}, children });
const video = (slug) => ({
  type: "mdxJsxFlowElement",
  name: "TalkVideo",
  attributes: [{ type: "mdxJsxAttribute", name: "slug", value: slug }],
  children: [],
});
const expression = { type: "mdxJsxAttributeValueExpression", value: "recording.slug" };

function links(node, found = []) {
  const href = node.properties?.href;
  if (node.tagName === "a" && String(href).startsWith("#t=")) found.push(`${node.children[0].value} ${href}`);
  for (const child of node.children ?? []) links(child, found);
  return found;
}

function run(children, options) {
  const tree = { type: "root", children };
  rehypeTalkTimecodes(options)(tree);
  return links(tree);
}

test("one recording: links carry no recording name", () => {
  assert.deepEqual(run([video("a"), el("p", text("Start 0:08:00 and 07:02 end"))]), ["0:08:00 #t=480", "07:02 #t=422"]);
});

test("no recording: nothing is linked", () => {
  assert.deepEqual(run([el("p", text("at 07:02"))]), []);
});

test("two recordings in one section: before, between and after them", () => {
  const found = run([
    el("h2", text("Section")),
    el("p", text("before 00:10")),
    video("a"),
    el("p", text("between 00:20")),
    video("b"),
    el("p", text("after 00:30")),
  ]);
  assert.deepEqual(found, ["00:10 #t=10&video=a", "00:20 #t=20&video=a", "00:30 #t=30&video=b"]);
});

test("a section with no recording takes the last recording above it", () => {
  const found = run([
    el("p", text("lead 00:07")),
    el("h2", text("One")),
    video("a"),
    video("b"),
    el("h2", text("Two")),
    el("p", text("here 00:40")),
    el("h2", text("Three")),
    video("c"),
    el("h2", text("Four")),
    el("p", text("there 01:00")),
  ]);
  assert.deepEqual(found, ["00:07 #t=7&video=a", "00:40 #t=40&video=b", "01:00 #t=60&video=c"]);
});

test("a recording inside a block, chapters in a list below it", () => {
  const found = run([
    el("h2", text("Section")),
    el("div", video("a")),
    el("ul", text("\n"), el("li", el("strong", text("00:36")), text(" — intro")), text("\n"), el("li", text("01:12 — next"))),
    el("details", video("b"), el("ul", el("li", text("02:00 — other")))),
  ]);
  assert.deepEqual(found, ["00:36 #t=36&video=a", "01:12 #t=72&video=a", "02:00 #t=120&video=b"]);
});

test("a range in plain text stays text", () => {
  assert.deepEqual(run([video("a"), el("p", text("Talk 03:05–51:55, then 18:40 – 19:10 and 1:00:00—1:10:00"))]), []);
});

test("a range with each end in its own element stays text, with any whitespace around the dash", () => {
  const found = run([
    video("a"),
    el("p", el("strong", text("03:05")), text("–"), el("strong", text("51:55"))),
    el("p", el("strong", text("03:05")), text("  –  "), el("strong", text("51:55"))),
    el("p", text("from "), el("em", text("03:05")), text(" — 51:55 talk")),
    el("p", text("from 03:05 –"), el("strong", text("51:55"))),
  ]);
  assert.deepEqual(found, []);
});

test("a formatted timecode followed by a dash and a number is a chapter, not a range", () => {
  const found = run([
    video("a"),
    el("ul", el("li", el("strong", text("03:05")), text(" — 3 examples")), text("\n"), el("li", el("strong", text("07:02")), text(" – questions"))),
  ]);
  assert.deepEqual(found, ["03:05 #t=185", "07:02 #t=422"]);
});

test("neighbouring blocks do not make a range", () => {
  const found = run([
    video("a"),
    el("ul", el("li", text("ends at 07:02")), text("\n"), el("li", text("– 08:00 starts"))),
    el("div", el("p", text("ends at 09:00")), el("p", text("– 10:00 starts"))),
  ]);
  assert.deepEqual(found, ["07:02 #t=422", "08:00 #t=480", "09:00 #t=540", "10:00 #t=600"]);
});

test("headings, code and existing links stay as they are", () => {
  const found = run([
    video("a"),
    el("h3", text("Chapter 07:02")),
    el("p", el("code", text("07:02")), text(" "), el("a", text("08:00")), text(" 09:00")),
  ]);
  assert.deepEqual(found, ["09:00 #t=540"]);
});

test("a slug written as an expression is not a target, but it counts as a player on the page", () => {
  const dynamic = video(expression);
  assert.deepEqual(run([dynamic, el("p", text("at 07:02"))]), []);
  assert.deepEqual(run([dynamic, video("a"), el("p", text("at 07:02"))]), ["07:02 #t=422&video=a"]);
  assert.deepEqual(run([video("a"), el("p", text("at 07:02")), dynamic]), ["07:02 #t=422&video=a"]);
});

test("timecodes of a recording that is not published stay text", () => {
  const found = run(
    [
      el("h2", text("One")),
      video("a"),
      el("p", text("here 00:05")),
      el("h2", text("Two")),
      video("draft"),
      el("p", text("there 00:40")),
      el("h2", text("Three")),
      el("p", text("after 00:50")),
    ],
    { published: ["a"] }
  );
  assert.deepEqual(found, ["00:05 #t=5&video=a"]);
  assert.deepEqual(run([video("draft"), el("p", text("at 00:40"))], { published: ["a"] }), []);
});

test("without the published option every recording counts", () => {
  assert.deepEqual(run([video("draft"), el("p", text("at 00:40"))]), ["00:40 #t=40"]);
});
