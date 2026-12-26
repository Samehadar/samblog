// Pages are built as directories, so GitHub Pages answers an internal link without the trailing slash with a redirect.
// Adds the slash to hand-written links in content, both Markdown links and raw <a href> in MDX.
export default function rehypeInternalTrailingSlash({ locales }) {
  const internalPage = new RegExp(`^/(${locales.join("|")})(/|$)`);

  function withSlash(href) {
    if (typeof href !== "string" || !internalPage.test(href)) return href;
    const cut = href.search(/[?#]/);
    const path = cut === -1 ? href : href.slice(0, cut);
    const rest = cut === -1 ? "" : href.slice(cut);
    if (path.endsWith("/") || path.slice(path.lastIndexOf("/") + 1).includes(".")) return href;
    return `${path}/${rest}`;
  }

  function visit(node) {
    if (node.type === "element" && node.tagName === "a" && node.properties) {
      node.properties.href = withSlash(node.properties.href);
    } else if ((node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") && node.name === "a") {
      for (const attribute of node.attributes ?? []) {
        if (attribute.type === "mdxJsxAttribute" && attribute.name === "href") attribute.value = withSlash(attribute.value);
      }
    }
    for (const child of node.children ?? []) visit(child);
  }

  return (tree) => visit(tree);
}
