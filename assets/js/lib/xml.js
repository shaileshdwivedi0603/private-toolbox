// XML formatting with the browser's own parser (DOMParser). Parsing XML this
// way never fetches anything: external DTDs and entities aren't loaded.

const escapeText = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttr = (s) => escapeText(s).replace(/"/g, "&quot;");

const NAME = /[A-Za-z_:À-￿][\w.:\-·À-￿]*/y;
const ENTITY = /^&(lt|gt|amp|apos|quot|#\d+|#x[0-9A-Fa-f]+);/;

/**
 * Checks that XML is well-formed and says where it isn't (line and column).
 * It runs before the browser's parser because that parser describes errors
 * with an inline style, which the page's security policy blocks (and the
 * privacy counter would report).
 */
export function checkWellFormed(text) {
  const s = String(text);
  let i = s.startsWith("﻿") ? 1 : 0;
  const start = i;
  const stack = [];
  let rootSeen = false, rootClosed = false, doctype = false;
  const pos = (at) => {
    const before = s.slice(0, at);
    return `line ${before.split("\n").length}, column ${at - before.lastIndexOf("\n")}`;
  };
  const fail = (msg, at = i) => { throw new Error(`Not well-formed XML (${pos(at)}): ${msg}`); };
  const name = () => {
    NAME.lastIndex = i;
    const m = NAME.exec(s);
    if (!m) fail("expected a name");
    i += m[0].length;
    return m[0];
  };
  const ws = () => { while (/\s/.test(s[i] ?? "")) i++; };
  const entities = (from, to) => {
    for (let at = s.indexOf("&", from); at !== -1 && at < to; at = s.indexOf("&", at + 1)) {
      if (!ENTITY.test(s.slice(at, at + 12)) && !(doctype && /^&[A-Za-z_][\w.-]*;/.test(s.slice(at, at + 64)))) {
        fail("a bare & must be written &amp;", at);
      }
    }
  };
  const textBetween = (from, to) => {
    entities(from, to);
    const t = s.slice(from, to);
    if (!stack.length && t.trim()) fail(rootClosed ? "text after the root element" : "text before the root element", from + t.search(/\S/));
  };
  while (i < s.length) {
    const lt = s.indexOf("<", i);
    if (lt === -1) { textBetween(i, s.length); break; }
    textBetween(i, lt);
    i = lt;
    if (s.startsWith("<!--", i)) {
      const end = s.indexOf("-->", i + 4);
      if (end === -1) fail("a comment is never closed");
      i = end + 3;
    } else if (s.startsWith("<![CDATA[", i)) {
      if (!stack.length) fail("CDATA is only allowed inside an element");
      const end = s.indexOf("]]>", i);
      if (end === -1) fail("a CDATA section is never closed");
      i = end + 3;
    } else if (s.startsWith("<?", i)) {
      const end = s.indexOf("?>", i);
      if (end === -1) fail("a <? … ?> instruction is never closed");
      if (/^<\?xml[\s?]/.test(s.slice(i, i + 6)) && i !== start) fail("the <?xml …?> declaration must come first, with nothing before it");
      i = end + 2;
    } else if (s.startsWith("<!DOCTYPE", i)) {
      if (rootSeen) fail("the DOCTYPE must come before the root element");
      doctype = true;
      let j = i + 9, depth = 0;
      for (; j < s.length; j++) {
        if (s[j] === "[") depth++;
        else if (s[j] === "]") depth--;
        else if (s[j] === '"' || s[j] === "'") { j = s.indexOf(s[j], j + 1); if (j === -1) fail("a quoted value in the DOCTYPE is never closed"); }
        else if (s[j] === ">" && depth <= 0) break;
      }
      if (j >= s.length) fail("the DOCTYPE is never closed");
      i = j + 1;
    } else if (s[i + 1] === "/") {
      i += 2;
      const n = name();
      ws();
      if (s[i] !== ">") fail(`expected > to end </${n}`);
      const open = stack.pop();
      if (!open) fail(`</${n}> has no opening tag`, lt);
      if (open.name !== n) fail(`</${n}> doesn't match <${open.name}> (opened on ${pos(open.at)})`, lt);
      i++;
      if (!stack.length) rootClosed = true;
    } else {
      i++;
      if (rootClosed) fail("only one root element is allowed", lt);
      const n = name();
      const attrs = new Set();
      for (;;) {
        const before = i;
        ws();
        if (s[i] === ">") { i++; stack.push({ name: n, at: lt }); rootSeen = true; break; }
        if (s.startsWith("/>", i)) { i += 2; rootSeen = true; if (!stack.length) rootClosed = true; break; }
        if (i >= s.length) fail(`<${n}> is never closed with >`, lt);
        if (i === before) fail(`expected a space, > or /> in <${n}>`);
        const at = i;
        const a = name();
        ws();
        if (s[i] !== "=") fail(`attribute ${a} needs = and a quoted value`);
        i++;
        ws();
        const q = s[i];
        if (q !== '"' && q !== "'") fail(`the value of ${a} must be in quotes`);
        const end = s.indexOf(q, i + 1);
        if (end === -1) fail(`the value of ${a} is never closed`);
        if (s.slice(i + 1, end).includes("<")) fail(`< isn't allowed in the value of ${a} (write &lt;)`);
        entities(i + 1, end);
        if (attrs.has(a)) fail(`attribute ${a} appears twice`, at);
        attrs.add(a);
        i = end + 1;
      }
    }
  }
  if (stack.length) fail(`<${stack[stack.length - 1].name}> is never closed`, stack[stack.length - 1].at);
  if (!rootSeen) fail("there's no root element", 0);
}

/** Parses XML; throws an Error with the line and column if it isn't well-formed. */
export function parseXml(text) {
  if (!String(text).trim()) throw new Error("Paste some XML first");
  checkWellFormed(text);
  const doc = new DOMParser().parseFromString(text, "application/xml");
  const error = doc.getElementsByTagName("parsererror")[0];
  if (error) {
    const message = (error.querySelector("div")?.textContent || error.textContent).trim()
      .replace(/^This page contains the following errors:/, "").replace(/Below is a rendering.*$/s, "").trim();
    throw new Error(`Not well-formed XML: ${message}`);
  }
  return doc;
}

const isBlank = (n) => n.nodeType === Node.TEXT_NODE && !n.nodeValue.trim();

function serialize(node, indent, depth, out) {
  const pad = indent === null ? "" : indent.repeat(depth);
  const nl = indent === null ? "" : "\n";
  switch (node.nodeType) {
    case Node.ELEMENT_NODE: {
      const attrs = [...node.attributes].map((a) => ` ${a.name}="${escapeAttr(a.value)}"`).join("");
      const children = [...node.childNodes].filter((c) => !isBlank(c));
      if (!children.length) { out.push(`${pad}<${node.nodeName}${attrs}/>${nl}`); return; }
      // Text mixed with elements (<p>Hello <b>you</b></p>) keeps its exact spacing
      const mixed = children.some((c) => c.nodeType === Node.TEXT_NODE || c.nodeType === Node.CDATA_SECTION_NODE);
      if (mixed) {
        const inner = [];
        for (const c of node.childNodes) serialize(c, null, 0, inner);
        out.push(`${pad}<${node.nodeName}${attrs}>${inner.join("")}</${node.nodeName}>${nl}`);
        return;
      }
      out.push(`${pad}<${node.nodeName}${attrs}>${nl}`);
      for (const c of children) serialize(c, indent, depth + 1, out);
      out.push(`${pad}</${node.nodeName}>${nl}`);
      return;
    }
    case Node.TEXT_NODE:
      if (indent === null || node.nodeValue.trim()) out.push(indent === null ? escapeText(node.nodeValue) : `${pad}${escapeText(node.nodeValue.trim())}${nl}`);
      return;
    case Node.CDATA_SECTION_NODE: out.push(`${pad}<![CDATA[${node.nodeValue}]]>${nl}`); return;
    case Node.COMMENT_NODE: out.push(`${pad}<!--${node.nodeValue}-->${nl}`); return;
    case Node.PROCESSING_INSTRUCTION_NODE: out.push(`${pad}<?${node.target} ${node.data}?>${nl}`); return;
    case Node.DOCUMENT_TYPE_NODE: {
      const id = node.publicId ? ` PUBLIC "${node.publicId}" "${node.systemId}"` : node.systemId ? ` SYSTEM "${node.systemId}"` : "";
      out.push(`${pad}<!DOCTYPE ${node.name}${id}>${nl}`);
      return;
    }
    default:
  }
}

/** Formats (indent: "  ", "    " or "\t") or minifies (indent: null) XML. Keeps the <?xml …?> declaration. */
export function formatXml(text, indent = "  ") {
  const doc = parseXml(text);
  const declaration = /^\s*(<\?xml[^?]*\?>)/.exec(text);
  const out = declaration ? [declaration[1] + (indent === null ? "" : "\n")] : [];
  for (const node of doc.childNodes) {
    if (indent === null && node.nodeType !== Node.ELEMENT_NODE) {
      const part = [];
      serialize(node, "", 0, part); // comments and the doctype stay, without the indentation
      out.push(part.join("").replace(/\n$/, ""));
    } else if (indent === null) {
      out.push(minify(node));
    } else {
      serialize(node, indent, 0, out);
    }
  }
  return out.join("");
}

// Minified: whitespace between elements is dropped, text inside elements kept
function minify(node) {
  const out = [];
  serialize(node, null, 0, out);
  return out.join("");
}

/** Counts for the status line: elements, attributes and the deepest nesting. */
export function xmlStats(doc) {
  let elements = 0, attributes = 0, depth = 0;
  const walk = (n, d) => {
    elements++; attributes += n.attributes.length; depth = Math.max(depth, d);
    for (const c of n.children) walk(c, d + 1);
  };
  if (doc.documentElement) walk(doc.documentElement, 1);
  return { elements, attributes, depth };
}
