// Runs a regex search off the main thread, so a pathological pattern
// (catastrophic backtracking) can be stopped instead of freezing the page.
// Each reply carries the request's id, so the page can ignore stale answers.
const LIMIT = 1000;

self.onmessage = ({ data: { id, pattern, flags, text } }) => {
  let regex;
  try {
    regex = new RegExp(pattern, flags.includes("g") ? flags : flags + "g");
  } catch (e) {
    self.postMessage({ id, error: e.message });
    return;
  }
  const matches = [];
  for (const m of text.matchAll(regex)) {
    matches.push({ index: m.index, text: m[0], groups: m.slice(1), named: m.groups || null });
    if (matches.length >= LIMIT || !flags.includes("g")) break;
  }
  self.postMessage({ id, matches, truncated: matches.length >= LIMIT });
};
