// Turns timecodes in articles with <TalkVideo> into links: the script in TalkVideo.astro plays the recording from that second.
// In an article with several recordings a timecode belongs to the closest one above it in the same section, to the first one
// of the section when it stands above them all, or else to the closest one above the section.
// Left as is: ranges ("03:05–51:55", usually a schedule), headings, code, text that is already a link
// and timecodes of a recording that is not in the `published` option.
const TIMECODE = /(?<![\d:]|\d\s?[–—-]\s?)(?:(\d{1,2}):)?(\d{1,2}):([0-5]\d)(?![\d:]|\s?[–—-]\s?\d)/g;
// A range whose ends sit in separate elements ("**03:05** – **51:55**"): a whole timecode on the other side of the dash.
const RANGE_END = /^\s*[–—-]\s*(?:\d{1,2}:)?\d{1,2}:[0-5]\d(?![\d:])/;
const RANGE_START = /(?<![\d:])(?:\d{1,2}:)?\d{1,2}:[0-5]\d\s*[–—-]\s*$/;
const SKIPPED = new Set(["a", "code", "pre", "h1", "h2", "h3", "h4", "h5", "h6"]);
const INLINE = new Set(["a", "b", "code", "del", "em", "i", "mark", "s", "small", "span", "strong", "sub", "sup", "u"]);
// Enough of a neighbouring node to see a dash and a timecode in it.
const NEAR = 24;

const attribute = (node, name) => node.attributes?.find((entry) => entry.name === name)?.value;

const isVideo = (node) => node.name === "TalkVideo";

// A slug written as an expression cannot be the target of a link: its value is not known here.
function slugOf(node) {
  const slug = isVideo(node) ? attribute(node, "slug") : undefined;
  return typeof slug === "string" ? slug : undefined;
}

const isInline = (node) => node.type === "text" || node.type === "mdxJsxTextElement" || INLINE.has(node.tagName);

// The text of a line as the reader sees it, without the blocks inside it.
function lineText(node) {
  if (node.type === "text") return node.value;
  return isInline(node) ? (node.children ?? []).map(lineText).join("") : "\n\n";
}

export default function rehypeTalkTimecodes({ published } = {}) {
  function linkText(node, href, before, after) {
    const { value } = node;
    const parts = [];
    let end = 0;
    for (const match of value.matchAll(TIMECODE)) {
      const [text, hours = 0, minutes, seconds] = match;
      const left = value.slice(0, match.index);
      const right = value.slice(match.index + text.length);
      // The node alone is judged by TIMECODE, as before: here only what the neighbours add.
      if (RANGE_END.test(right + after) && !RANGE_END.test(right)) continue;
      if (RANGE_START.test(before + left) && !RANGE_START.test(left)) continue;
      const time = Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
      parts.push(
        { type: "text", value: value.slice(end, match.index) },
        { type: "element", tagName: "a", properties: { href: href(time) }, children: [{ type: "text", value: text }] }
      );
      end = match.index + text.length;
    }
    if (!parts.length) return [node];
    parts.push({ type: "text", value: value.slice(end) });
    return parts.filter((part) => part.type !== "text" || part.value);
  }

  function linkNode(node, state, before = "", after = "") {
    if (!node.children || SKIPPED.has(node.tagName ?? node.name)) return;
    const texts = node.children.map(lineText);
    node.children = node.children.flatMap((child, index) => {
      state.slug = slugOf(child) ?? state.slug;
      if (!isInline(child)) {
        linkNode(child, state);
        return [child];
      }
      const head = (before + texts.slice(0, index).join("")).slice(-NEAR);
      const tail = (texts.slice(index + 1).join("") + after).slice(0, NEAR);
      if (child.type !== "text") linkNode(child, state, head, tail);
      else if (state.href()) return linkText(child, state.href(), head, tail);
      return [child];
    });
  }

  const findVideos = (node) => [...(isVideo(node) ? [node] : []), ...(node.children ?? []).flatMap(findVideos)];
  const findSlugs = (node) => findVideos(node).map(slugOf).filter(Boolean);

  return (tree) => {
    const slugs = findSlugs(tree);
    if (!slugs.length) return;
    // Without the name of a recording a link means the first player of the page, whatever its slug is.
    const several = findVideos(tree).length > 1;

    const sections = [[]];
    for (const node of tree.children) {
      if (node.tagName === "h2") sections.push([]);
      sections.at(-1).push(node);
    }

    let above = slugs[0];
    for (const section of sections) {
      const own = section.flatMap(findSlugs);
      const state = {
        slug: own[0] ?? above,
        href() {
          if (published && !published.includes(this.slug)) return;
          const video = several ? `&video=${this.slug}` : "";
          return (time) => `#t=${time}${video}`;
        },
      };
      for (const node of section) linkNode({ type: "root", children: [node] }, state);
      above = own.at(-1) ?? above;
    }
  };
}
