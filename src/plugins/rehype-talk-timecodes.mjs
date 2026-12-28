// Turns timecodes in articles with <TalkVideo> into links: the script in TalkVideo.astro plays the recording from that second.
// In an article with several recordings a timecode belongs to the one from the same section, or else to the closest one above.
// Left as is: ranges ("03:05–51:55", usually a schedule), headings, code and text that is already a link.
const TIMECODE = /(?<![\d:]|\d\s?[–—-]\s?)(?:(\d{1,2}):)?(\d{1,2}):([0-5]\d)(?![\d:]|\s?[–—-]\s?\d)/g;
const SKIPPED = new Set(["a", "code", "pre", "h1", "h2", "h3", "h4", "h5", "h6"]);

const attribute = (node, name) => node.attributes?.find((entry) => entry.name === name)?.value;

export default function rehypeTalkTimecodes() {
  function linkText(node, href) {
    const parts = [];
    let end = 0;
    for (const match of node.value.matchAll(TIMECODE)) {
      const [text, hours = 0, minutes, seconds] = match;
      const time = Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
      parts.push(
        { type: "text", value: node.value.slice(end, match.index) },
        { type: "element", tagName: "a", properties: { href: href(time) }, children: [{ type: "text", value: text }] }
      );
      end = match.index + text.length;
    }
    if (!parts.length) return [node];
    parts.push({ type: "text", value: node.value.slice(end) });
    return parts.filter((part) => part.type !== "text" || part.value);
  }

  function linkNode(node, href) {
    if (!node.children || SKIPPED.has(node.tagName ?? node.name)) return;
    node.children = node.children.flatMap((child) => {
      if (child.type === "text") return linkText(child, href);
      linkNode(child, href);
      return [child];
    });
  }

  function findSlugs(node) {
    const own = node.name === "TalkVideo" ? [attribute(node, "slug")] : [];
    return [...own, ...(node.children ?? []).flatMap(findSlugs)];
  }

  return (tree) => {
    const slugs = findSlugs(tree);
    if (!slugs.length) return;

    const sections = [[]];
    for (const node of tree.children) {
      if (node.tagName === "h2") sections.push([]);
      sections.at(-1).push(node);
    }

    let slug = slugs[0];
    for (const section of sections) {
      slug = section.flatMap(findSlugs)[0] ?? slug;
      const video = slugs.length > 1 ? `&video=${slug}` : "";
      for (const node of section) {
        const wrapper = { type: "root", children: [node] };
        linkNode(wrapper, (time) => `#t=${time}${video}`);
      }
    }
  };
}
