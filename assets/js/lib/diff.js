// Line diff using Myers' O(ND) algorithm (the one git uses by default).
// Returns [{ type: "equal" | "add" | "del", text, aLine, bLine }] in order.

function toLines(text) {
  if (text === "") return [];
  const lines = text.split(/\r?\n/);
  if (lines[lines.length - 1] === "") lines.pop(); // ignore one trailing newline
  return lines;
}

export function diffLines(aText, bText, { ignoreWhitespace = false } = {}) {
  const a = toLines(aText), b = toLines(bText);
  const key = ignoreWhitespace ? (s) => s.replace(/\s+/g, " ").trim() : (s) => s;
  const ka = a.map(key), kb = b.map(key);
  const n = a.length, m = b.length, max = n + m;
  const offset = max;
  const v = new Int32Array(2 * max + 2);
  // trace[d] holds v[k] for k in [-d, d] after step d, for walking back the path
  const trace = [];
  let found = false;

  for (let d = 0; d <= max && !found; d++) {
    for (let k = -d; k <= d; k += 2) {
      let x;
      if (k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])) x = v[offset + k + 1]; // insertion
      else x = v[offset + k - 1] + 1; // deletion
      let y = x - k;
      while (x < n && y < m && ka[x] === kb[y]) { x++; y++; }
      v[offset + k] = x;
      if (x >= n && y >= m) found = true;
    }
    trace.push(v.slice(offset - d, offset + d + 1));
  }

  const result = [];
  let x = n, y = m;
  for (let d = trace.length - 1; d > 0; d--) {
    const prev = trace[d - 1];
    const get = (k) => prev[k + (d - 1)];
    const k = x - y;
    const down = k === -d || (k !== d && get(k - 1) < get(k + 1));
    const prevK = down ? k + 1 : k - 1;
    const prevX = get(prevK), prevY = prevX - prevK;
    const startX = down ? prevX : prevX + 1;
    while (x > startX) { result.push({ type: "equal", text: a[x - 1], aLine: x, bLine: y }); x--; y--; }
    if (down) result.push({ type: "add", text: b[prevY], bLine: prevY + 1 });
    else result.push({ type: "del", text: a[prevX], aLine: prevX + 1 });
    x = prevX; y = prevY;
  }
  while (x > 0) { result.push({ type: "equal", text: a[x - 1], aLine: x, bLine: y }); x--; y--; }
  return result.reverse();
}

export function summarize(diff) {
  return {
    added: diff.filter((d) => d.type === "add").length,
    removed: diff.filter((d) => d.type === "del").length,
    unchanged: diff.filter((d) => d.type === "equal").length,
  };
}
