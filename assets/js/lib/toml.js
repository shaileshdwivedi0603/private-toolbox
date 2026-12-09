// TOML 1.0 reading and writing, for JSON ↔ TOML. Dates and times stay as
// text in JSON (JSON has no date type); integers too large for JavaScript
// numbers also stay as text so no digits are lost.

class TomlError extends Error {}

const BARE = /^[A-Za-z0-9_-]+$/;
const DATETIME = /^\d{4}-\d{2}-\d{2}(?:[Tt ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:[Zz]|[+-]\d{2}:\d{2})?)?|^\d{2}:\d{2}:\d{2}(?:\.\d+)?/;

/** Parses TOML text into a plain object. Errors say which line is wrong. */
export function parseToml(text) {
  const s = String(text).replace(/\r\n/g, "\n");
  let i = 0;
  const root = {};
  const defined = new Set(); // tables created by a [header], which can't be defined twice
  const inline = new WeakSet(); // inline tables and static arrays can't be extended later
  let current = root;

  const line = () => s.slice(0, i).split("\n").length;
  const fail = (msg) => { throw new TomlError(`Line ${line()}: ${msg}`); };
  const ws = () => { while (s[i] === " " || s[i] === "\t") i++; };
  const comment = () => { if (s[i] === "#") while (i < s.length && s[i] !== "\n") i++; };
  const endOfLine = () => {
    ws(); comment();
    if (i < s.length && s[i] !== "\n") fail(`unexpected "${s[i]}" (one key = value per line)`);
    i++;
  };
  // blank lines and comments, including inside arrays
  const gap = () => { for (;;) { ws(); comment(); if (s[i] === "\n") i++; else return; } };

  function key() {
    const parts = [];
    for (;;) {
      ws();
      if (s[i] === '"') parts.push(basicString());
      else if (s[i] === "'") parts.push(literalString());
      else {
        const m = /^[A-Za-z0-9_-]+/.exec(s.slice(i));
        if (!m) fail("expected a key");
        parts.push(m[0]); i += m[0].length;
      }
      ws();
      if (s[i] !== ".") return parts;
      i++;
    }
  }

  function escape() {
    const c = s[i++];
    const simple = { b: "\b", t: "\t", n: "\n", f: "\f", r: "\r", '"': '"', "\\": "\\" }[c];
    if (simple !== undefined) return simple;
    if (c === "u" || c === "U") {
      const hex = s.slice(i, i + (c === "u" ? 4 : 8));
      if (!/^[0-9A-Fa-f]+$/.test(hex) || hex.length !== (c === "u" ? 4 : 8)) fail(`bad escape \\${c}${hex}`);
      i += hex.length;
      return String.fromCodePoint(parseInt(hex, 16));
    }
    return fail(`unknown escape \\${c}`);
  }

  function basicString() {
    if (s.startsWith('"""', i)) {
      i += 3;
      if (s[i] === "\n") i++;
      let out = "";
      for (;;) {
        if (i >= s.length) fail('a """ string is never closed');
        if (s.startsWith('"""', i)) {
          let end = i + 3;
          while (s[end] === '"' && end - i < 5) end++; // up to two quotes may end the content
          out += s.slice(i, end - 3); i = end;
          return out;
        }
        if (s[i] === "\\") {
          if (/^\\[ \t]*\n/.test(s.slice(i))) { i++; while (/\s/.test(s[i])) i++; continue; } // line-ending backslash
          i++; out += escape(); continue;
        }
        out += s[i++];
      }
    }
    i++;
    let out = "";
    for (;;) {
      const c = s[i];
      if (c === undefined || c === "\n") fail("a string is never closed");
      if (c === '"') { i++; return out; }
      if (c === "\\") { i++; out += escape(); continue; }
      out += c; i++;
    }
  }

  function literalString() {
    if (s.startsWith("'''", i)) {
      i += 3;
      if (s[i] === "\n") i++;
      const end = s.indexOf("'''", i);
      if (end === -1) fail("a ''' string is never closed");
      let stop = end + 3;
      while (s[stop] === "'" && stop - end < 5) stop++;
      const out = s.slice(i, stop - 3);
      i = stop;
      return out;
    }
    i++;
    const end = s.indexOf("'", i);
    const nl = s.indexOf("\n", i);
    if (end === -1 || (nl !== -1 && nl < end)) fail("a string is never closed");
    const out = s.slice(i, end);
    i = end + 1;
    return out;
  }

  function value() {
    ws();
    const c = s[i];
    if (c === '"') return basicString();
    if (c === "'") return literalString();
    if (c === "[") {
      i++;
      const arr = [];
      for (;;) {
        gap();
        if (s[i] === "]") { i++; inline.add(arr); return arr; }
        arr.push(value());
        gap();
        if (s[i] === ",") { i++; continue; }
        if (s[i] === "]") { i++; inline.add(arr); return arr; }
        fail("expected , or ] in an array");
      }
    }
    if (c === "{") {
      i++;
      const table = {};
      ws();
      if (s[i] === "}") { i++; inline.add(table); return table; }
      for (;;) {
        const k = key();
        if (s[i] !== "=") fail("expected = after a key");
        i++;
        assign(table, k, value());
        ws();
        if (s[i] === ",") { i++; continue; }
        if (s[i] === "}") { i++; inline.add(table); return table; }
        fail("expected , or } in an inline table (inline tables must be on one line)");
      }
    }
    const rest = s.slice(i, s.indexOf("\n", i) === -1 ? s.length : s.indexOf("\n", i));
    const date = DATETIME.exec(rest);
    if (date) { i += date[0].length; return date[0]; }
    const m = /^[^\s,\]}#]+/.exec(rest);
    if (!m) fail("expected a value");
    i += m[0].length;
    return scalar(m[0]);
  }

  function scalar(t) {
    if (t === "true") return true;
    if (t === "false") return false;
    if (/^[+-]?(inf|nan)$/.test(t)) fail(`${t} has no JSON equivalent`);
    if (/^0x[0-9A-Fa-f](_?[0-9A-Fa-f])*$/.test(t)) return big(BigInt(t.replace(/_/g, "")));
    if (/^0o[0-7](_?[0-7])*$/.test(t)) return big(BigInt(t.replace(/_/g, "")));
    if (/^0b[01](_?[01])*$/.test(t)) return big(BigInt(t.replace(/_/g, "")));
    if (/^[+-]?(0|[1-9](_?\d)*)$/.test(t)) return big(BigInt(t.replace(/_/g, "")));
    if (/^[+-]?(0|[1-9](_?\d)*)(\.\d(_?\d)*)?([eE][+-]?\d(_?\d)*)?$/.test(t)) return Number(t.replace(/_/g, ""));
    return fail(`"${t}" isn't a valid value (strings need quotes)`);
  }
  const big = (n) => (n <= BigInt(Number.MAX_SAFE_INTEGER) && n >= BigInt(Number.MIN_SAFE_INTEGER) ? Number(n) : String(n));

  function assign(table, parts, v) {
    let t = table;
    for (const p of parts.slice(0, -1)) {
      if (t[p] === undefined) t[p] = {};
      else if (typeof t[p] !== "object" || Array.isArray(t[p]) || inline.has(t[p])) fail(`"${parts.join(".")}" extends a value that is already set`);
      t = t[p];
    }
    const last = parts[parts.length - 1];
    if (last in t) fail(`"${parts.join(".")}" is set twice`);
    t[last] = v;
  }

  function header() {
    const array = s.startsWith("[[", i);
    i += array ? 2 : 1;
    const parts = key();
    if (array ? !s.startsWith("]]", i) : s[i] !== "]") fail(`expected ${array ? "]]" : "]"} to close the table name`);
    i += array ? 2 : 1;
    endOfLine();
    let t = root;
    parts.forEach((p, n) => {
      const last = n === parts.length - 1;
      if (last && array) {
        if (t[p] === undefined) t[p] = [];
        if (!Array.isArray(t[p]) || inline.has(t[p])) fail(`"${parts.join(".")}" is already a value, not an array of tables`);
        const item = {};
        t[p].push(item);
        t = item;
        return;
      }
      if (t[p] === undefined) t[p] = {};
      let next = t[p];
      if (Array.isArray(next) && !inline.has(next)) next = next[next.length - 1]; // the latest [[table]]
      if (typeof next !== "object" || next === null || Array.isArray(next) || inline.has(next)) fail(`"${parts.join(".")}" is already a value`);
      t = next;
    });
    if (!array) {
      const id = parts.join("\u0000");
      if (defined.has(id)) fail(`[${parts.join(".")}] is defined twice`);
      defined.add(id);
    }
    current = t;
  }

  for (;;) {
    gap();
    if (i >= s.length) break;
    if (s[i] === "[") { header(); continue; }
    const k = key();
    if (s[i] !== "=") fail(`expected = after "${k.join(".")}"`);
    i++;
    assign(current, k, value());
    endOfLine();
  }
  return root;
}

// ---------- writing ----------

const quoteKey = (k) => (BARE.test(k) ? k : JSON.stringify(k));
const path = (parts) => parts.map(quoteKey).join(".");
const isTable = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isTableArray = (v) => Array.isArray(v) && v.length > 0 && v.every(isTable);

function inlineValue(v, where) {
  if (v === null) throw new TomlError(`${where}: TOML has no null. Remove the key or use a value`);
  if (typeof v === "string") return JSON.stringify(v).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  if (typeof v === "number") {
    if (!Number.isFinite(v)) throw new TomlError(`${where}: ${v} can't be written`);
    return String(v);
  }
  if (typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return `[${v.map((x, n) => inlineValue(x, `${where}[${n}]`)).join(", ")}]`;
  return `{ ${Object.entries(v).map(([k, x]) => `${quoteKey(k)} = ${inlineValue(x, `${where}.${k}`)}`).join(", ")} }`;
}

/** Writes a JSON object as TOML: plain keys first, then [tables] and [[arrays of tables]]. */
export function toToml(obj) {
  if (!isTable(obj)) throw new TomlError("TOML needs an object ({ … }) at the top, not a list or a single value");
  const out = [];
  const section = (o, parts, header) => {
    const plain = Object.entries(o).filter(([, v]) => !isTable(v) && !isTableArray(v));
    const tables = Object.entries(o).filter(([, v]) => isTable(v));
    const arrays = Object.entries(o).filter(([, v]) => isTableArray(v));
    if (header && (plain.length || (!tables.length && !arrays.length))) {
      if (out.length) out.push("");
      out.push(header);
    }
    for (const [k, v] of plain) out.push(`${quoteKey(k)} = ${inlineValue(v, [...parts, k].join("."))}`);
    for (const [k, v] of tables) section(v, [...parts, k], `[${path([...parts, k])}]`);
    for (const [k, list] of arrays) {
      for (const item of list) {
        if (out.length) out.push("");
        out.push(`[[${path([...parts, k])}]]`);
        section(item, [...parts, k], null);
      }
    }
  };
  section(obj, [], null);
  return out.join("\n") + "\n";
}

export { TomlError };
