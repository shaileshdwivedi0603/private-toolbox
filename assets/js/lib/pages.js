// Page-range text like "1-3, 5, 8-" -> groups of zero-based page indices.
// Each comma-separated item becomes one group: [[0,1,2],[4],[7,8,9]] for 10 pages.

export function parsePageRanges(text, pageCount) {
  const items = String(text).split(",").map((s) => s.trim()).filter(Boolean);
  if (!items.length) throw new Error("Enter pages, for example 1-3, 5, 8-");
  return items.map((item) => {
    const m = /^(\d+)?\s*(-)?\s*(\d+)?$/.exec(item);
    if (!m || (!m[1] && !m[3])) throw new Error(`"${item}" isn't a page or range (use 2, 2-5 or 7-)`);
    const start = m[1] ? Number(m[1]) : 1;
    const end = m[2] ? (m[3] ? Number(m[3]) : pageCount) : start;
    if (start < 1 || end > pageCount) throw new Error(`"${item}" is outside the document's ${pageCount} page${pageCount === 1 ? "" : "s"}`);
    if (start > end) throw new Error(`"${item}" goes backwards`);
    return Array.from({ length: end - start + 1 }, (_, i) => start - 1 + i);
  });
}
