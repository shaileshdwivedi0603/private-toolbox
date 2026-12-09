// JSONPath queries (RFC 9535): $.store.book[0].title, $..author, $.book[?@.price < 10],
// slices [1:3], wildcards and unions. Filters are parsed and evaluated here,
// never turned into code (no eval), so a pasted path can't run anything.

const NOTHING = Symbol("nothing");

class PathError extends Error {}

function lexer(src) {
  let i = 0;
  const peek = () => src[i];
  const fail = (msg) => { throw new PathError(`${msg} (at character ${i + 1})`); };
  const ws = () => { while (/\s/.test(src[i] || "")) i++; };
  const eat = (t) => { ws(); if (src.startsWith(t, i)) { i += t.length; return true; } return false; };
  const expect = (t) => { if (!eat(t)) fail(`expected ${t}`); };
  const name = () => {
    const m = /^[A-Za-z_\u0080-￿][\w\u0080-￿]*/.exec(src.slice(i));
    if (!m) fail("expected a name");
    i += m[0].length;
    return m[0];
  };
  const string = () => {
    ws();
    const q = src[i];
    if (q !== "'" && q !== '"') fail("expected a quoted name");
    i++;
    let out = "";
    while (src[i] !== q) {
      if (i >= src.length) fail("a quoted name is never closed");
      if (src[i] === "\\") {
        i++;
        const c = src[i++];
        const map = { b: "\b", f: "\f", n: "\n", r: "\r", t: "\t", "/": "/", "\\": "\\", "'": "'", '"': '"' };
        if (c === "u") { out += String.fromCharCode(parseInt(src.slice(i, i + 4), 16)); i += 4; } else if (c in map) out += map[c];
        else fail(`unknown escape \\${c}`);
      } else out += src[i++];
    }
    i++;
    return out;
  };
  const number = () => {
    ws();
    const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][-+]?\d+)?/.exec(src.slice(i));
    if (!m) return null;
    i += m[0].length;
    return Number(m[0]);
  };
  return { peek, fail, ws, eat, expect, name, string, number, done: () => { ws(); return i >= src.length; } };
}

// ---------- parsing ----------

/** Parses a path into segments: [{ descendant, selectors: [...] }]. */
export function parsePath(path) {
  const L = lexer(String(path).trim());
  if (!L.eat("$")) L.fail("a path starts with $");
  const segments = parseSegments(L);
  if (!L.done()) L.fail(`unexpected "${L.peek()}"`);
  return segments;
}

function parseSegments(L) {
  const segments = [];
  for (;;) {
    L.ws();
    if (L.eat("..")) {
      if (L.eat("*")) segments.push({ descendant: true, selectors: [{ type: "wild" }] });
      else if (L.peek() === "[") segments.push({ descendant: true, selectors: brackets(L) });
      else segments.push({ descendant: true, selectors: [{ type: "name", name: L.name() }] });
    } else if (L.eat(".")) {
      if (L.eat("*")) segments.push({ selectors: [{ type: "wild" }] });
      else segments.push({ selectors: [{ type: "name", name: L.name() }] });
    } else if (L.peek() === "[") {
      segments.push({ selectors: brackets(L) });
    } else {
      return segments;
    }
  }
}

function brackets(L) {
  L.expect("[");
  const selectors = [];
  do {
    L.ws();
    const c = L.peek();
    if (c === "'" || c === '"') selectors.push({ type: "name", name: L.string() });
    else if (L.eat("*")) selectors.push({ type: "wild" });
    else if (L.eat("?")) selectors.push({ type: "filter", expr: orExpr(L) });
    else {
      const start = L.number();
      L.ws();
      if (L.peek() === ":") {
        L.eat(":");
        const end = L.number();
        let step = null;
        if (L.eat(":")) step = L.number();
        selectors.push({ type: "slice", start, end, step });
      } else if (start === null) {
        L.fail("expected a name, index, slice, * or ?filter");
      } else {
        if (!Number.isInteger(start)) L.fail("an index must be a whole number");
        selectors.push({ type: "index", index: start });
      }
    }
    L.ws();
  } while (L.eat(","));
  L.expect("]");
  return selectors;
}

// Filters: || && ! ( ) comparisons, existence tests and functions
function orExpr(L) {
  let left = andExpr(L);
  while (L.eat("||")) left = { op: "||", left, right: andExpr(L) };
  return left;
}
function andExpr(L) {
  let left = basic(L);
  while (L.eat("&&")) left = { op: "&&", left, right: basic(L) };
  return left;
}
function basic(L) {
  L.ws();
  if (L.eat("!")) {
    L.ws();
    return { op: "!", arg: basic(L) };
  }
  if (L.eat("(")) {
    const e = orExpr(L);
    L.expect(")");
    return e;
  }
  const left = comparable(L);
  L.ws();
  for (const op of ["==", "!=", "<=", ">=", "<", ">"]) {
    if (L.eat(op)) return { op, left, right: comparable(L) };
  }
  if (left.type === "literal") L.fail("a filter needs a comparison or a test like @.name");
  return { op: "test", arg: left };
}
function comparable(L) {
  L.ws();
  const c = L.peek();
  if (c === "'" || c === '"') return { type: "literal", value: L.string() };
  if (c === "@" || c === "$") {
    L.eat(c);
    return { type: "query", root: c, segments: parseSegments(L) };
  }
  for (const [word, value] of [["true", true], ["false", false], ["null", null]]) {
    if (L.eat(word)) return { type: "literal", value };
  }
  const n = L.number();
  if (n !== null) return { type: "literal", value: n };
  for (const f of ["length", "count", "match", "search", "value"]) {
    if (L.eat(`${f}(`)) {
      const args = [comparable(L)];
      while (L.eat(",")) args.push(comparable(L));
      L.expect(")");
      return { type: "function", name: f, args };
    }
  }
  return L.fail("expected a value, @, $ or a function");
}

// ---------- evaluating ----------

const norm = (path, key) => (typeof key === "number" ? `${path}[${key}]` : `${path}['${String(key).replace(/\\/g, "\\\\").replace(/'/g, "\\'")}']`);

function children(node) {
  const v = node.value;
  if (Array.isArray(v)) return v.map((x, i) => ({ value: x, path: norm(node.path, i) }));
  if (v && typeof v === "object") return Object.keys(v).map((k) => ({ value: v[k], path: norm(node.path, k) }));
  return [];
}

function descendants(node) {
  const out = [node];
  for (const c of children(node)) out.push(...descendants(c));
  return out;
}

function select(node, sel, root) {
  const v = node.value;
  switch (sel.type) {
    case "name":
      return v && typeof v === "object" && !Array.isArray(v) && Object.prototype.hasOwnProperty.call(v, sel.name)
        ? [{ value: v[sel.name], path: norm(node.path, sel.name) }] : [];
    case "wild": return children(node);
    case "index": {
      if (!Array.isArray(v)) return [];
      const i = sel.index < 0 ? v.length + sel.index : sel.index;
      return i >= 0 && i < v.length ? [{ value: v[i], path: norm(node.path, i) }] : [];
    }
    case "slice": {
      if (!Array.isArray(v)) return [];
      const step = sel.step ?? 1;
      if (step === 0) return [];
      const len = v.length;
      const n = (x) => (x < 0 ? len + x : x);
      const out = [];
      if (step > 0) {
        const lo = Math.min(Math.max(n(sel.start ?? 0), 0), len), hi = Math.min(Math.max(n(sel.end ?? len), 0), len);
        for (let i = lo; i < hi; i += step) out.push({ value: v[i], path: norm(node.path, i) });
      } else {
        const hi = Math.min(Math.max(n(sel.start ?? len - 1), -1), len - 1), lo = Math.min(Math.max(n(sel.end ?? -len - 1), -1), len - 1);
        for (let i = hi; i > lo; i += step) out.push({ value: v[i], path: norm(node.path, i) });
      }
      return out;
    }
    case "filter":
      return children(node).filter((c) => truthy(evaluate(sel.expr, c, root)));
    default: return [];
  }
}

function run(segments, start, root) {
  let nodes = [start];
  for (const seg of segments) {
    const next = [];
    for (const node of nodes) {
      const targets = seg.descendant ? descendants(node) : [node];
      for (const t of targets) for (const sel of seg.selectors) next.push(...select(t, sel, root));
    }
    nodes = next;
  }
  return nodes;
}

const equal = (a, b) => {
  if (a === NOTHING || b === NOTHING) return a === b;
  return JSON.stringify(a) === JSON.stringify(b) && (typeof a === typeof b);
};
function compare(op, a, b) {
  if (op === "==") return equal(a, b);
  if (op === "!=") return !equal(a, b);
  const comparable = (typeof a === "number" && typeof b === "number") || (typeof a === "string" && typeof b === "string");
  if (op === "<=" || op === ">=") { if (equal(a, b)) return true; }
  if (!comparable) return false;
  return op[0] === "<" ? a < b : a > b;
}

function value(expr, node, root) {
  if (expr.type === "literal") return expr.value;
  if (expr.type === "query") {
    const found = run(expr.segments, expr.root === "@" ? node : { value: root, path: "$" }, root);
    return found.length === 1 ? found[0].value : NOTHING; // a comparison needs exactly one value
  }
  if (expr.type === "function") return callFunction(expr, node, root);
  return NOTHING;
}

function callFunction(expr, node, root) {
  const arg = (n) => value(expr.args[n], node, root);
  switch (expr.name) {
    case "length": {
      const v = arg(0);
      if (typeof v === "string") return [...v].length;
      if (Array.isArray(v)) return v.length;
      if (v && typeof v === "object") return Object.keys(v).length;
      return NOTHING;
    }
    case "count": return expr.args[0].type === "query" ? run(expr.args[0].segments, expr.args[0].root === "@" ? node : { value: root, path: "$" }, root).length : NOTHING;
    case "value": return arg(0);
    case "match":
    case "search": {
      const [text, pattern] = [arg(0), arg(1)];
      if (typeof text !== "string" || typeof pattern !== "string") return false;
      try {
        return new RegExp(expr.name === "match" ? `^(?:${pattern})$` : pattern, "u").test(text);
      } catch (e) { return false; }
    }
    default: return NOTHING;
  }
}

function evaluate(expr, node, root) {
  switch (expr.op) {
    case "||": return truthy(evaluate(expr.left, node, root)) || truthy(evaluate(expr.right, node, root));
    case "&&": return truthy(evaluate(expr.left, node, root)) && truthy(evaluate(expr.right, node, root));
    case "!": return !truthy(evaluate(expr.arg, node, root));
    case "test":
      if (expr.arg.type === "query") return run(expr.arg.segments, expr.arg.root === "@" ? node : { value: root, path: "$" }, root).length > 0;
      return value(expr.arg, node, root) === true;
    default: return compare(expr.op, value(expr.left, node, root), value(expr.right, node, root));
  }
}
const truthy = (x) => x === true;

/** Runs a JSONPath query on a value: [{ path: "$['store']['book'][0]", value }]. */
export function query(data, path) {
  return run(parsePath(path), { value: data, path: "$" }, data);
}

export { PathError };
