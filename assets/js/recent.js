// "Recently used" tools: a short list of tool names, kept only in this
// browser's localStorage. Nothing a person types or opens is ever stored.
const KEY = "recentTools";
const MAX = 6;

export function getRecent() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list.filter((s) => typeof s === "string") : [];
  } catch (e) {
    return []; // storage blocked (private mode) or corrupted: just show nothing
  }
}

export function addRecent(slug) {
  try {
    localStorage.setItem(KEY, JSON.stringify([slug, ...getRecent().filter((s) => s !== slug)].slice(0, MAX)));
  } catch (e) { /* not remembered; nothing else depends on it */ }
}

export function clearRecent() {
  try { localStorage.removeItem(KEY); } catch (e) { /* nothing to clear */ }
}
