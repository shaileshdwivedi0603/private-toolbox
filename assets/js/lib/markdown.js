// Markdown (CommonMark basics plus GitHub tables, task lists, strikethrough and
// autolinks) parsed into a tree, then rendered with a builder function: the
// preview builds DOM nodes from text (never HTML strings), and the same tree
// renders to escaped HTML for copying. Raw HTML in the Markdown is shown as
// text, javascript: links become plain text, and only embedded (data:) images
// are drawn, because loading any other image would mean a network request.

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([^`\s]*)[^`]*$/;
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
const HR = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const QUOTE = /^ {0,3}> ?/;
const ITEM = /^( {0,3})([-*+]|\d{1,9}[.)])([ \t]+|$)/;
const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
const HTML_BLOCK = /^ {0,3}<(\/?[A-Za-z][\w-]*[\s/>]|!--)/;
const blank = (l) => !l.trim();
const indentOf = (l) => l.match(/^ */)[0].length;

function startsBlock(l) {
  return FENCE.test(l) || HEADING.test(l) || HR.test(l) || QUOTE.test(l) || /^ {0,3}([-*+]|1[.)])[ \t]+\S/.test(l) || HTML_BLOCK.test(l);
}

function splitRow(line) {
  let t = line.trim();
  if (t.startsWith("|")) t = t.slice(1);
  if (t.endsWith("|") && !t.endsWith("\\|")) t = t.slice(0, -1);
  return t.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
}

/** Parses Markdown text into a list of block nodes. */
export function parseMarkdown(text) {
  return blocks(String(text).replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n"));
}

function blocks(lines) {
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (blank(line)) { i++; continue; }
    let m;
    if ((m = FENCE.exec(line))) {
      const fence = m[1];
      const code = [];
      i++;
      while (i < lines.length && !new RegExp(`^ {0,3}${fence[0] === "`" ? "`" : "~"}{${fence.length},}\\s*$`).test(lines[i])) code.push(lines[i++]);
      i++;
      out.push({ type: "code", lang: m[2] || "", text: code.join("\n") });
      continue;
    }
    if ((m = HEADING.exec(line))) { out.push({ type: "heading", level: m[1].length, children: inline(m[2] || "") }); i++; continue; }
    if (HR.test(line)) { out.push({ type: "hr" }); i++; continue; }
    if (QUOTE.test(line)) {
      const inner = [];
      while (i < lines.length && !blank(lines[i]) && (QUOTE.test(lines[i]) || !startsBlock(lines[i]))) inner.push(lines[i++].replace(QUOTE, ""));
      out.push({ type: "quote", children: blocks(inner) });
      continue;
    }
    if (ITEM.test(line)) { i = list(lines, i, out); continue; }
    if (line.includes("|") && i + 1 < lines.length && TABLE_RULE.test(lines[i + 1]) && lines[i + 1].includes("-")) {
      const head = splitRow(line);
      const align = splitRow(lines[i + 1]).map((c) => (c.startsWith(":") && c.endsWith(":") ? "center" : c.endsWith(":") ? "right" : c.startsWith(":") ? "left" : ""));
      i += 2;
      const rows = [];
      while (i < lines.length && !blank(lines[i]) && lines[i].includes("|")) rows.push(splitRow(lines[i++]));
      out.push({ type: "table", align, head: head.map(inline), rows: rows.map((r) => head.map((_, c) => inline(r[c] ?? ""))) });
      continue;
    }
    if (indentOf(line) >= 4) {
      const code = [];
      while (i < lines.length && (indentOf(lines[i]) >= 4 || blank(lines[i]))) code.push(lines[i++].slice(4));
      while (code.length && blank(code[code.length - 1])) code.pop();
      out.push({ type: "code", lang: "", text: code.join("\n") });
      continue;
    }
    if (HTML_BLOCK.test(line)) {
      const html = [];
      while (i < lines.length && !blank(lines[i])) html.push(lines[i++]);
      out.push({ type: "html", text: html.join("\n") });
      continue;
    }
    const para = [line.replace(/^ +/, "")]; // trailing spaces matter: two of them make a line break
    i++;
    while (i < lines.length && !blank(lines[i]) && !startsBlock(lines[i])) {
      if (/^ {0,3}=+\s*$/.test(lines[i])) {
        out.push({ type: "heading", level: 1, children: inline(para.join("\n").trim()) });
        para.length = 0;
        i++;
        break;
      }
      para.push(lines[i++].replace(/^ +/, ""));
    }
    if (para.length) out.push({ type: "paragraph", children: inline(para.join("\n").replace(/\s+$/, "")) });
  }
  return out;
}

function list(lines, i, out) {
  const first = ITEM.exec(lines[i]);
  const ordered = /\d/.test(first[2]);
  const marker = ordered ? first[2].slice(-1) : first[2];
  const node = { type: "list", ordered, start: ordered ? Number(first[2].slice(0, -1)) : 1, items: [], loose: false };
  while (i < lines.length) {
    const m = ITEM.exec(lines[i]);
    if (!m || /\d/.test(m[2]) !== ordered || m[2].slice(ordered ? -1 : 0) !== marker) break;
    const gap = m[3].length > 4 || !m[3] ? 1 : m[3].length;
    const contentIndent = m[1].length + m[2].length + gap;
    const item = [lines[i].slice(m[3].length > 4 ? m[1].length + m[2].length + 1 : m[0].length)];
    i++;
    while (i < lines.length) {
      const l = lines[i];
      if (blank(l)) {
        let j = i;
        while (j < lines.length && blank(lines[j])) j++;
        if (j < lines.length && indentOf(lines[j]) >= contentIndent) { item.push(...lines.slice(i, j).map(() => "")); i = j; node.loose = true; continue; }
        break;
      }
      if (indentOf(l) >= contentIndent) { item.push(l.slice(contentIndent)); i++; continue; }
      if (ITEM.test(l) || startsBlock(l)) break;
      item.push(l.trim()); // a lazy continuation line
      i++;
    }
    let task = null;
    const t = /^\[([ xX])\][ \t]+/.exec(item[0]);
    if (t) { task = t[1] !== " "; item[0] = item[0].slice(t[0].length); }
    node.items.push({ task, children: blocks(item) });
    let j = i;
    while (j < lines.length && blank(lines[j])) j++;
    if (j > i && j < lines.length && ITEM.test(lines[j])) { node.loose = true; i = j; }
  }
  out.push(node);
  return i;
}

// ---------- inline ----------

const PUNCT = /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/;

/** Is this link target safe to keep? Web, mail and relative links only. */
export function safeUrl(url) {
  const u = String(url).trim();
  if (/^(https?:|mailto:)/i.test(u)) return u;
  if (/^[a-z][a-z0-9+.-]*:/i.test(u) || /^\s*\/\//.test(u)) return null;
  return u;
}
const embeddedImage = (src) => /^data:image\/(png|jpe?g|gif|webp|avif);base64,[A-Za-z0-9+/=\s]+$/i.test(src);

function linkTarget(text, at) {
  // ( url "title" ) starting at `at`, which is "("
  const m = /^\(\s*(<[^>]*>|[^\s()]*(?:\([^\s()]*\)[^\s()]*)*)(?:\s+("[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/.exec(text.slice(at));
  if (!m) return null;
  return { href: m[1].replace(/^<|>$/g, ""), title: m[2] ? m[2].slice(1, -1) : "", length: m[0].length };
}

function closingBracket(text, from) {
  let depth = 0;
  for (let i = from; i < text.length; i++) {
    if (text[i] === "\\") { i++; continue; }
    if (text[i] === "`") { const end = text.indexOf("`", i + 1); if (end !== -1) i = end; continue; }
    if (text[i] === "[") depth++;
    if (text[i] === "]" && depth-- === 0) return i;
  }
  return -1;
}

function findClose(text, delim, from) {
  for (let i = from; i < text.length; i++) {
    if (text[i] === "\\") { i++; continue; }
    if (text[i] === "`") { const end = text.indexOf("`", i + 1); if (end !== -1) { i = end; continue; } }
    if (text.startsWith(delim, i) && !/\s/.test(text[i - 1]) && i > from) {
      if (delim[0] === "_" && /[\p{L}\p{N}]/u.test(text[i + delim.length] || "")) continue;
      if (delim.length === 1 && text[i + 1] === delim) { i++; continue; } // part of a longer run
      return i;
    }
  }
  return -1;
}

/** Parses inline Markdown into nodes. */
export function inline(text) {
  const out = [];
  let buf = "";
  const flush = () => { if (buf) { out.push({ type: "text", text: buf }); buf = ""; } };
  const push = (node) => { flush(); out.push(node); };
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    const rest = text.slice(i);
    if (c === "\\" && text[i + 1] === "\n") { push({ type: "br" }); i += 2; continue; }
    if (c === "\\" && PUNCT.test(text[i + 1] || "")) { buf += text[i + 1]; i += 2; continue; }
    if (c === "\n") {
      if (/ {2,}$/.test(buf)) { buf = buf.replace(/ +$/, ""); push({ type: "br" }); } else buf += "\n";
      i++;
      continue;
    }
    if (c === "`") {
      const run = /^`+/.exec(rest)[0];
      const end = text.indexOf(run, i + run.length);
      if (end !== -1 && text[end + run.length] !== "`") {
        let code = text.slice(i + run.length, end).replace(/\n/g, " ");
        if (/^ .* $/.test(code) && code.trim()) code = code.slice(1, -1);
        push({ type: "code", text: code });
        i = end + run.length;
        continue;
      }
      buf += run; i += run.length; continue;
    }
    if (c === "!" && text[i + 1] === "[") {
      const close = closingBracket(text, i + 2);
      const target = close !== -1 && text[close + 1] === "(" ? linkTarget(text, close + 1) : null;
      if (target) {
        push({ type: "image", src: target.href, alt: text.slice(i + 2, close), title: target.title });
        i = close + 1 + target.length;
        continue;
      }
    }
    if (c === "[") {
      const close = closingBracket(text, i + 1);
      const target = close !== -1 && text[close + 1] === "(" ? linkTarget(text, close + 1) : null;
      if (target) {
        const children = inline(text.slice(i + 1, close));
        const href = safeUrl(target.href);
        if (href === null) { flush(); out.push(...children); } else push({ type: "link", href, title: target.title, children });
        i = close + 1 + target.length;
        continue;
      }
    }
    let m;
    if (c === "<" && (m = /^<((?:https?:\/\/|mailto:)[^\s<>]+|[^\s<>@]+@[^\s<>@]+\.[^\s<>]+)>/i.exec(rest))) {
      const href = /^(https?:|mailto:)/i.test(m[1]) ? m[1] : `mailto:${m[1]}`;
      push({ type: "link", href, title: "", children: [{ type: "text", text: m[1] }] });
      i += m[0].length;
      continue;
    }
    if ((c === "h" || c === "w") && !/[\p{L}\p{N}]/u.test(text[i - 1] || "") && (m = /^(?:https?:\/\/|www\.)[^\s<]*[^\s<.,:;"')\]!?*_~]/i.exec(rest))) {
      push({ type: "link", href: m[0].startsWith("www.") ? `https://${m[0]}` : m[0], title: "", children: [{ type: "text", text: m[0] }] });
      i += m[0].length;
      continue;
    }
    if ((c === "*" || c === "_" || c === "~") && !/\s/.test(text[i + 1] || " ")) {
      const run = /^(\*+|_+|~+)/.exec(rest)[0];
      const leftWord = c === "_" && /[\p{L}\p{N}]/u.test(text[i - 1] || "");
      const tries = c === "~" ? (run.length >= 2 ? ["~~"] : []) : run.length >= 3 ? [c.repeat(3), c.repeat(2), c] : run.length === 2 ? [c.repeat(2), c] : [c];
      let done = false;
      for (const delim of leftWord ? [] : tries) {
        const end = findClose(text, delim, i + delim.length);
        if (end === -1) continue;
        const inner = inline(text.slice(i + delim.length, end));
        const node = delim === "~~" ? { type: "del", children: inner }
          : delim.length === 3 ? { type: "strong", children: [{ type: "em", children: inner }] }
            : { type: delim.length === 2 ? "strong" : "em", children: inner };
        push(node);
        i = end + delim.length;
        done = true;
        break;
      }
      if (done) continue;
      buf += run; i += run.length; continue;
    }
    buf += c;
    i++;
  }
  flush();
  return out;
}

// ---------- rendering ----------

/**
 * Renders the tree with h(tag, attributes, ...children), where children are
 * strings (text) or whatever h returns. The preview passes the DOM builder.
 */
export function render(nodes, h) {
  const inl = (list) => list.map((n) => {
    switch (n.type) {
      case "text": return n.text;
      case "code": return h("code", {}, n.text);
      case "em": case "strong": case "del": return h(n.type, {}, ...inl(n.children));
      case "br": return h("br", {});
      case "link": return h("a", { href: n.href, title: n.title || null, rel: "noopener noreferrer" }, ...inl(n.children));
      case "image": return embeddedImage(n.src) ? h("img", { src: n.src, alt: n.alt, title: n.title || null })
        : h("span", { class: "md-image", title: `Not loaded: ${n.src}` }, `🖼 ${n.alt || "image"}`);
      default: return "";
    }
  });
  const block = (n, tight) => {
    switch (n.type) {
      case "heading": return h(`h${n.level}`, {}, ...inl(n.children));
      case "paragraph": return tight ? inl(n.children) : h("p", {}, ...inl(n.children));
      case "code": return h("pre", {}, h("code", { class: n.lang ? `language-${n.lang}` : null }, n.text));
      case "quote": return h("blockquote", {}, ...n.children.map((c) => block(c)));
      case "hr": return h("hr", {});
      case "html": return h("pre", { class: "md-html" }, n.text);
      case "list": return h(n.ordered ? "ol" : "ul", { start: n.ordered && n.start !== 1 ? String(n.start) : null },
        ...n.items.map((item) => h("li", { class: item.task === null ? null : "task" },
          item.task === null ? null : h("input", { type: "checkbox", disabled: true, checked: item.task }),
          ...item.children.flatMap((c) => [block(c, !n.loose)].flat()))));
      case "table": return h("table", {},
        h("thead", {}, h("tr", {}, ...n.head.map((cell, i) => h("th", { align: n.align[i] || null }, ...inl(cell))))),
        h("tbody", {}, ...n.rows.map((row) => h("tr", {}, ...row.map((cell, i) => h("td", { align: n.align[i] || null }, ...inl(cell)))))));
      default: return "";
    }
  };
  return nodes.map((n) => block(n));
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const VOID = new Set(["br", "hr", "img", "input"]);

/** The same tree as an HTML string, with every piece of text escaped. */
export function toHtml(nodes) {
  const h = (tag, attrs, ...kids) => {
    const a = Object.entries(attrs).filter(([, v]) => v !== null && v !== false && v !== undefined)
      .map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${esc(v)}"`)).join("");
    const inner = kids.flat(Infinity).filter((k) => k !== null && k !== undefined).map((k) => (typeof k === "string" ? esc(k) : k.html)).join("");
    return { html: VOID.has(tag) ? `<${tag}${a}>` : `<${tag}${a}>${inner}</${tag}>` };
  };
  return render(nodes, h).flat(Infinity).map((x) => (typeof x === "string" ? esc(x) : x.html)).join("\n") + "\n";
}
