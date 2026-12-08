// Reading .eml emails (the standard internet email format: RFC 5322 + MIME),
// as saved by Gmail, Thunderbird, Apple Mail and most other email programs.
// Returns the same shape as readMsg() in email.js.

// One character per byte, so binary parts survive until they're decoded
function toBinaryString(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return s;
}
const toBytes = (binary) => Uint8Array.from(binary, (c) => c.charCodeAt(0));

function decodeText(bytes, charset) {
  const label = (charset || "utf-8").trim().toLowerCase();
  try {
    return new TextDecoder(label === "us-ascii" || label === "ascii" ? "windows-1252" : label).decode(bytes);
  } catch (e) {
    return new TextDecoder("windows-1252").decode(bytes); // unknown charset label
  }
}

// Raw header bytes: UTF-8 if valid (common in modern mail), otherwise Windows-1252
function rawHeaderText(binary) {
  const bytes = toBytes(binary);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch (e) {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

function decodeQuotedPrintable(binary, inHeader = false) {
  let s = inHeader ? binary.replace(/_/g, " ") : binary.replace(/=\r?\n/g, ""); // soft line breaks
  s = s.replace(/=([0-9A-Fa-f]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  return toBytes(s);
}

function decodeBase64(binary) {
  let clean = binary.replace(/[^A-Za-z0-9+/]/g, ""); // line breaks, padding, stray characters
  if (clean.length % 4 === 1) clean = clean.slice(0, -1); // a lone leftover character holds no whole byte
  return toBytes(atob(clean + "=".repeat((4 - (clean.length % 4)) % 4)));
}

// RFC 2047 encoded words: =?utf-8?B?...?= and =?iso-8859-1?Q?...?=
export function decodeHeader(binary) {
  const text = rawHeaderText(binary);
  return text
    .replace(/(=\?[^?]+\?[BbQq]\?[^?]*\?=)\s+(?==\?)/g, "$1") // spaces between encoded words don't count
    .replace(/=\?([^?*]+)(?:\*[^?]*)?\?([BbQq])\?([^?]*)\?=/g, (whole, charset, enc, data) => {
      try {
        const bytes = enc.toUpperCase() === "B" ? decodeBase64(data) : decodeQuotedPrintable(data, true);
        return decodeText(bytes, charset);
      } catch (e) {
        return whole;
      }
    });
}

function parseHeaders(block) {
  const headers = [];
  for (const line of block.replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/)) { // unfold continuation lines
    const i = line.indexOf(":");
    if (i > 0) headers.push([line.slice(0, i).trim().toLowerCase(), line.slice(i + 1).trim()]);
  }
  return {
    get: (name) => headers.find(([n]) => n === name)?.[1] ?? "",
  };
}

// Parameters of a header like Content-Type / Content-Disposition, including
// RFC 2231 forms: filename*=utf-8''R%C3%A9sum%C3%A9.pdf and filename*0*=...; filename*1*=...
export function parseParams(value) {
  const [main, ...rest] = value.split(/;(?=(?:[^"]*"[^"]*")*[^"]*$)/);
  const params = {}, pieces = {};
  for (const part of rest) {
    const m = /^\s*([^=\s*]+)(\*(\d+))?(\*)?\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([^\s;]*))/.exec(part);
    if (!m) continue;
    const [, rawName, , index, extended, quoted, plain] = m;
    const name = rawName.toLowerCase();
    const val = quoted !== undefined ? quoted.replace(/\\(.)/g, "$1") : plain;
    if (index !== undefined || extended) (pieces[name] ??= []).push({ index: Number(index ?? 0), val, extended: !!extended });
    else params[name] = val;
  }
  for (const [name, list] of Object.entries(pieces)) {
    list.sort((a, b) => a.index - b.index);
    let charset = "utf-8", binary = "";
    list.forEach((p, n) => {
      let v = p.val;
      if (p.extended && n === 0 && /^[^']*'[^']*'/.test(v)) {
        charset = v.slice(0, v.indexOf("'")) || "utf-8";
        v = v.slice(v.indexOf("'", v.indexOf("'") + 1) + 1);
      }
      binary += p.extended ? v.replace(/%([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))) : v;
    });
    params[name] = decodeText(toBytes(binary), charset);
  }
  return { value: main.trim().toLowerCase(), params };
}

function parseEntity(binary) {
  const split = /\r?\n\r?\n/.exec(binary);
  const headerBlock = split ? binary.slice(0, split.index) : binary;
  const body = split ? binary.slice(split.index + split[0].length) : "";
  const headers = parseHeaders(headerBlock);
  const type = parseParams(headers.get("content-type") || "text/plain; charset=us-ascii");
  const disposition = parseParams(headers.get("content-disposition") || "");
  const entity = { headers, type, disposition, body, parts: [] };
  if (type.value.startsWith("multipart/") && type.params.boundary) {
    const boundary = type.params.boundary;
    const escaped = boundary.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const sections = body.split(new RegExp(`(?:^|\\r?\\n)--${escaped}(?:--)?[ \\t]*(?=\\r?\\n|$)\\r?\\n?`));
    // [0] is the preamble; after the closing boundary comes the epilogue (missing if the file was cut short)
    const closed = new RegExp(`(?:^|\\n)--${escaped}--`).test(body);
    entity.parts = sections.slice(1, closed ? -1 : undefined).filter((s) => s.trim()).map(parseEntity);
  }
  return entity;
}

function decodeBody(entity) {
  const cte = entity.headers.get("content-transfer-encoding").toLowerCase();
  if (cte === "base64") return decodeBase64(entity.body);
  if (cte === "quoted-printable") return decodeQuotedPrintable(entity.body);
  return toBytes(entity.body);
}

// "Ada <ada@example.com>, "Smith, Bob" <bob@x.org>" -> [{name, email}]
export function parseAddresses(value) {
  const list = [];
  // split before decoding, so a comma inside an encoded name doesn't split it
  for (const item of value.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)(?![^<]*>)/)) {
    const text = decodeHeader(item).trim().replace(/^[^"<]*:\s*|;$/g, "").trim(); // group syntax: "Team: a@x, b@y;"
    if (!text) continue;
    const angle = /^(.*?)<([^>]*)>\s*$/.exec(text);
    if (angle) list.push({ name: angle[1].trim().replace(/^"(.*)"$/, "$1").replace(/\\(.)/g, "$1"), email: angle[2].trim() });
    else list.push({ name: "", email: text.replace(/^"(.*)"$/, "$1") });
  }
  return list;
}

/** Reads a .eml file (ArrayBuffer) into the same shape as readMsg(). */
export function readEml(buffer) {
  const root = parseEntity(toBinaryString(new Uint8Array(buffer)));
  const h = root.headers;
  if (!h.get("from") && !h.get("subject") && !h.get("date") && !h.get("content-type")) {
    throw new Error("This doesn't look like an email (.eml) file");
  }

  let html = null, text = null, charset = null;
  const attachments = [];
  const walk = (entity) => {
    if (entity.parts.length) {
      entity.parts.forEach(walk);
      return;
    }
    const mime = entity.type.value;
    const name = entity.disposition.params.filename || entity.type.params.name || "";
    const isAttachment = entity.disposition.value === "attachment" || Boolean(name);
    if (!isAttachment && mime === "text/html" && html === null) {
      html = decodeText(decodeBody(entity), entity.type.params.charset);
      charset ??= entity.type.params.charset;
    } else if (!isAttachment && mime === "text/plain" && text === null) {
      text = decodeText(decodeBody(entity), entity.type.params.charset);
      charset = entity.type.params.charset || charset;
    } else if (mime === "message/rfc822") {
      const inner = parseEntity(entity.headers.get("content-transfer-encoding").toLowerCase() === "base64"
        ? toBinaryString(decodeBody(entity)) : entity.body);
      attachments.push({ name: `${decodeHeader(inner.headers.get("subject")) || name || "Email"} (attached email)`, embedded: true, size: 0 });
    } else {
      const bytes = decodeBody(entity);
      const contentId = entity.headers.get("content-id").replace(/^<|>$/g, "");
      attachments.push({
        name: name || (contentId ? `inline-${contentId.split("@")[0]}` : "attachment"),
        size: bytes.length, mime, contentId,
        hidden: false, embedded: false,
        bytes: () => bytes,
      });
    }
  };
  walk(root);
  // images shown inside the email aren't listed again as attachments; unused ones are
  for (const a of attachments) {
    a.hidden = Boolean(a.contentId) && html !== null && html.includes(`cid:${a.contentId}`);
  }

  const date = h.get("date") ? new Date(h.get("date")) : null;
  const from = parseAddresses(h.get("from"))[0] || { name: "", email: "" };
  return {
    subject: decodeHeader(h.get("subject")),
    from,
    to: parseAddresses(h.get("to")), cc: parseAddresses(h.get("cc")), bcc: parseAddresses(h.get("bcc")),
    date: date && !Number.isNaN(date.getTime()) ? date : null,
    text: text ?? "",
    html,
    attachments,
    encoding: (charset || "us-ascii").toLowerCase(),
  };
}

// Outlook .msg files are OLE compound files: they start with D0 CF 11 E0 A1 B1 1A E1
export const isOutlookMsg = (buffer) => {
  const b = new Uint8Array(buffer, 0, Math.min(8, buffer.byteLength));
  return [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every((v, i) => b[i] === v);
};
