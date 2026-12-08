// Reading Outlook .msg emails, and turning any email (.msg, or .eml via mime.js) into a printable document.
// Uses window.MsgReader and window.decompressRTF from assets/vendor/msgreader.js.
import { codepageLabel, rtfToHtml } from "./rtf.js";

// Code pages whose text is already Unicode (no legacy decoding needed)
const UNICODE_CODEPAGES = new Set([65001, 1200, 1201, 12000, 12001]);

function parse(buffer, ansiEncoding) {
  const reader = new window.MsgReader(buffer);
  if (ansiEncoding) reader.parserConfig = { ansiEncoding };
  const data = reader.getFileData();
  if (data.error) throw new Error(`This doesn't look like an Outlook .msg file (${data.error})`);
  return { reader, data };
}

const toDate = (text) => {
  const d = text ? new Date(text) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};

/** Reads an Outlook .msg file (ArrayBuffer) into a plain description of the email. */
export function readMsg(buffer) {
  let parsed;
  try {
    parsed = parse(buffer);
  } catch (e) {
    throw new Error(e.message.startsWith("This doesn't") ? e.message : "This file couldn't be read as an Outlook .msg email");
  }
  // Older (non-Unicode) emails store text in a legacy character set: read again with the right one
  const codepage = parsed.data.internetCodepage;
  let encoding = "unicode";
  if (codepage && !UNICODE_CODEPAGES.has(codepage)) {
    encoding = codepageLabel(codepage);
    parsed = parse(buffer, encoding);
  }
  const { reader, data } = parsed;

  const people = (type) => (data.recipients || []).filter((r) => r.recipType === type)
    .map((r) => ({ name: r.name || "", email: r.smtpAddress || r.email || "" }));

  // The body: HTML if there is one (directly, or wrapped inside Outlook's RTF), plus plain text
  let html = typeof data.bodyHtml === "string" && data.bodyHtml.trim() ? data.bodyHtml : null;
  if (!html && data.html instanceof Uint8Array) html = new TextDecoder("utf-8").decode(data.html);
  if (!html && data.compressedRtf?.length && window.decompressRTF) {
    try {
      html = rtfToHtml(Uint8Array.from(window.decompressRTF(Array.from(data.compressedRtf))));
    } catch (e) {
      html = null; // fall back to the plain-text body
    }
  }

  const attachments = (data.attachments || []).map((a) => {
    if (a.innerMsgContent) {
      return { name: `${a.innerMsgContentFields?.subject || a.name || "Email"} (attached email)`, embedded: true, size: 0 };
    }
    return {
      name: a.fileName || a.fileNameShort || a.name || "attachment",
      size: a.contentLength || 0,
      mime: a.attachMimeTag || "",
      contentId: a.pidContentId || "",
      hidden: Boolean(a.attachmentHidden),
      embedded: false,
      bytes: () => reader.getAttachment(a).content,
    };
  });

  return {
    subject: data.subject || "",
    from: { name: data.senderName || "", email: data.senderSmtpAddress || data.senderEmail || "" },
    to: people("to"), cc: people("cc"), bcc: people("bcc"),
    date: toDate(data.messageDeliveryTime || data.clientSubmitTime || data.creationTime),
    text: data.body || "",
    html,
    attachments,
    encoding,
  };
}

const formatPeople = (list) => list.map((p) => (p.name && p.email && p.name !== p.email ? `${p.name} <${p.email}>` : p.email || p.name)).join(", ");

/**
 * Builds the HTML document shown in the preview and printed to PDF.
 * - The email's own HTML is parsed with DOMParser, which never runs anything,
 *   and is shown in a sandboxed frame that can't run scripts either.
 * - Remote images (tracking pixels) are removed and counted, so nothing even tries to load.
 * - Inline images (cid:) are pointed at local copies from the attachments: imageUrl(contentId).
 */
// Drops on…= attributes from every tag before parsing. Browsers check inline event
// handlers against the page's policy while parsing (even in DOMParser documents,
// which never run them), and each one would show up as "blocked" in the header.
const stripEventAttributes = (html) =>
  html.replace(/<[^>]+>/g, (tag) => tag.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, ""));

export function buildEmailDocument(email, { stylesheet, imageUrl = () => null, dateText }) {
  const source = email.html ? stripEventAttributes(email.html) : "<!doctype html><html><head></head><body></body></html>";
  const doc = new DOMParser().parseFromString(source, "text/html");
  let remoteImages = 0;

  for (const node of doc.querySelectorAll("script, base, iframe, object, embed, form, link, meta[http-equiv]")) node.remove();
  for (const node of doc.querySelectorAll("*")) {
    for (const attr of [...node.attributes]) {
      if (/^on/i.test(attr.name)) node.removeAttribute(attr.name);
      if (/^\s*javascript:/i.test(attr.value)) node.removeAttribute(attr.name);
    }
  }
  for (const img of doc.querySelectorAll("img")) {
    const src = img.getAttribute("src") || "";
    if (/^cid:/i.test(src)) {
      const url = imageUrl(src.slice(4));
      if (url) img.setAttribute("src", url);
      else img.removeAttribute("src");
    } else if (/^(https?:)?\/\//i.test(src)) {
      remoteImages++;
      img.removeAttribute("src");
      img.removeAttribute("srcset");
      img.setAttribute("alt", "[remote image not loaded]");
      img.classList.add("remote-image");
    }
  }

  // Our header: built from text nodes, so names and subjects can never act as HTML
  const el = (tag, cls, text) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const header = el("header", "email-header");
  header.append(el("h1", "email-subject", email.subject || "(no subject)"));
  const table = el("table", "email-meta");
  const rows = [["From", formatPeople(email.from.email || email.from.name ? [email.from] : [])],
    ["Date", dateText || ""], ["To", formatPeople(email.to)], ["Cc", formatPeople(email.cc)], ["Bcc", formatPeople(email.bcc)],
    ["Attachments", email.attachments.filter((a) => !a.hidden).map((a) => a.name).join(", ")]];
  for (const [label, value] of rows) {
    if (!value) continue;
    const tr = el("tr");
    tr.append(el("th", null, label), el("td", null, value));
    table.append(tr);
  }
  header.append(table);
  if (remoteImages) {
    header.append(el("p", "email-note", `${remoteImages} remote image${remoteImages === 1 ? " was" : "s were"} not loaded, to protect your privacy (they are often used for tracking).`));
  }

  const body = doc.body;
  if (!email.html) body.append(el("div", "plain-body", email.text || "(this email has no text)"));
  body.prepend(header);
  body.classList.add("email-document");

  const title = doc.querySelector("title") || doc.head.appendChild(doc.createElement("title"));
  title.textContent = email.subject || "Email";
  const css = doc.createElement("link");
  css.rel = "stylesheet";
  css.href = stylesheet;
  doc.head.append(css);
  const meta = doc.createElement("meta");
  meta.setAttribute("charset", "utf-8");
  doc.head.prepend(meta);

  return { html: `<!doctype html>\n${doc.documentElement.outerHTML}`, remoteImages };
}
