// CSV reading and writing (RFC 4180: quoted fields, "" for a quote, line breaks
// inside quotes), plus conversion to and from JSON and Markdown tables.

export const DELIMITERS = [[",", "Comma"], ["\t", "Tab"], [";", "Semicolon"], ["|", "Pipe"]];

/** Guesses the delimiter from the first lines: the one that appears the same number of times on each. */
export function detectDelimiter(text) {
  const lines = String(text).split(/\r?\n/).filter((l) => l.trim()).slice(0, 20);
  let best = ",", bestScore = 0;
  for (const [d] of DELIMITERS) {
    const counts = lines.map((l) => countOutsideQuotes(l, d));
    if (!counts[0]) continue;
    const consistent = counts.filter((c) => c === counts[0]).length;
    const score = consistent * 100 + counts[0];
    if (score > bestScore) { best = d; bestScore = score; }
  }
  return best;
}

function countOutsideQuotes(line, d) {
  let n = 0, quoted = false;
  for (const ch of line) {
    if (ch === '"') quoted = !quoted;
    else if (ch === d && !quoted) n++;
  }
  return n;
}

/** Parses CSV text into rows of strings. */
export function parseCsv(text, delimiter = detectDelimiter(text)) {
  const s = String(text).replace(/^﻿/, ""); // Excel's byte-order mark
  const rows = [];
  let row = [], field = "", i = 0, quoted = false, line = 1, quoteLine = 0;
  while (i < s.length) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"') {
        if (s[i + 1] === '"') { field += '"'; i += 2; continue; }
        quoted = false; i++; continue;
      }
      if (ch === "\n") line++;
      field += ch; i++; continue;
    }
    if (ch === '"' && field === "") { quoted = true; quoteLine = line; i++; continue; }
    if (ch === delimiter) { row.push(field); field = ""; i++; continue; }
    if (ch === "\r" || ch === "\n") {
      row.push(field); rows.push(row); row = []; field = "";
      i += ch === "\r" && s[i + 1] === "\n" ? 2 : 1;
      line++;
      continue;
    }
    field += ch; i++;
  }
  if (quoted) throw new Error(`A quoted field that starts on line ${quoteLine} is never closed (missing ")`);
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0] === "")); // skip blank lines
}

const needsQuotes = (value, d) => value.includes(d) || /["\r\n]/.test(value) || /^\s|\s$/.test(value);

/** Writes rows (arrays of values) as CSV. */
export function toCsv(rows, delimiter = ",") {
  return rows.map((row) => row.map((v) => {
    const s = v == null ? "" : String(v);
    return needsQuotes(s, delimiter) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(delimiter)).join("\n") + "\n";
}

// "42" -> 42, "true" -> true; keeps "007", "1e5" and "" as text
function typed(value) {
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(value) && value.length < 16) return Number(value);
  if (value === "true" || value === "false") return value === "true";
  return value;
}

/** Header names for the columns: blanks become column_N, repeats get _2, _3. */
export function headerNames(first, width) {
  const seen = {};
  return Array.from({ length: width }, (_, i) => {
    let name = (first[i] ?? "").trim() || `column_${i + 1}`;
    if (seen[name]) name = `${name}_${++seen[name]}`;
    else seen[name] = 1;
    return name;
  });
}

/** CSV text -> an array of objects (or of arrays, without a header row). */
export function csvToJson(text, { header = true, types = true, delimiter } = {}) {
  const rows = parseCsv(text, delimiter || detectDelimiter(text));
  const value = (v) => (types ? typed(v) : v);
  if (!header) return rows.map((r) => r.map(value));
  if (!rows.length) return [];
  const width = Math.max(...rows.map((r) => r.length));
  const names = headerNames(rows[0], width);
  return rows.slice(1).map((r) => Object.fromEntries(names.map((n, i) => [n, value(r[i] ?? "")])));
}

// { a: { b: 1 }, c: [1, 2] } -> { "a.b": 1, c: "[1,2]" }
function flatten(obj, prefix = "", out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length) flatten(v, key, out);
    else out[key] = Array.isArray(v) || (v && typeof v === "object") ? JSON.stringify(v) : v;
  }
  return out;
}

/** JSON (an array of objects, an array of arrays, or one object) -> CSV text. Nested objects become a.b columns. */
export function jsonToCsv(value, delimiter = ",") {
  const list = Array.isArray(value) ? value : [value];
  if (!list.length) return "";
  if (list.every(Array.isArray)) return toCsv(list.map((r) => r.map((v) => (v && typeof v === "object" ? JSON.stringify(v) : v))), delimiter);
  if (!list.every((x) => x && typeof x === "object" && !Array.isArray(x))) {
    throw new Error("Expected a list of objects ([{...}, {...}]) or a list of rows ([[...], [...]])");
  }
  const flat = list.map((x) => flatten(x));
  const columns = [];
  for (const row of flat) for (const k of Object.keys(row)) if (!columns.includes(k)) columns.push(k);
  return toCsv([columns, ...flat.map((row) => columns.map((c) => row[c]))], delimiter);
}

// ---------- Markdown tables ----------

const cellText = (v) => String(v ?? "").replace(/\r?\n/g, " ").replace(/\|/g, "\\|").trim();
const width = (s) => [...s].length;

/** Rows -> a Markdown table; the first row is the header. align: "left" | "center" | "right" | "" per column. */
export function toMarkdownTable(rows, align = []) {
  if (!rows.length) return "";
  const cols = Math.max(...rows.map((r) => r.length));
  const cells = rows.map((r) => Array.from({ length: cols }, (_, i) => cellText(r[i])));
  const widths = Array.from({ length: cols }, (_, i) => Math.max(3, ...cells.map((r) => width(r[i]))));
  const padTo = (s, w, a) => {
    const gap = w - width(s);
    if (a === "right") return " ".repeat(gap) + s;
    if (a === "center") return " ".repeat(Math.floor(gap / 2)) + s + " ".repeat(Math.ceil(gap / 2));
    return s + " ".repeat(gap);
  };
  const line = (r) => `| ${r.map((c, i) => padTo(c, widths[i], align[i])).join(" | ")} |`;
  const rule = `| ${widths.map((w, i) => {
    const a = align[i];
    if (a === "center") return `:${"-".repeat(w - 2)}:`;
    if (a === "right") return `${"-".repeat(w - 1)}:`;
    if (a === "left") return `:${"-".repeat(w - 1)}`;
    return "-".repeat(w);
  }).join(" | ")} |`;
  return [line(cells[0]), rule, ...cells.slice(1).map(line)].join("\n") + "\n";
}

/** A Markdown table -> rows (header first). Returns the column alignment too. */
export function parseMarkdownTable(text) {
  const split = (line) => {
    let t = line.trim();
    if (t.startsWith("|")) t = t.slice(1);
    if (t.endsWith("|") && !t.endsWith("\\|")) t = t.slice(0, -1);
    return t.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
  };
  const lines = String(text).split(/\r?\n/).filter((l) => l.trim());
  const ruleIndex = lines.findIndex((l) => /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/.test(l));
  if (ruleIndex !== 1) throw new Error("Not a Markdown table: the second line should be like | --- | --- |");
  const align = split(lines[1]).map((c) => (c.startsWith(":") && c.endsWith(":") ? "center" : c.endsWith(":") ? "right" : c.startsWith(":") ? "left" : ""));
  return { rows: [split(lines[0]), ...lines.slice(2).map(split)], align };
}
