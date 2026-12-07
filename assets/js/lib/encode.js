// Text encodings. All Base64 functions work on UTF-8, so emoji and accents survive.

export function bytesToBase64(bytes) {
  let binary = "";
  // in chunks: String.fromCharCode(...big array) would overflow the call stack
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export function base64ToBytes(text) {
  let s = String(text).replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (s.length % 4 === 1 || /[^A-Za-z0-9+/=]/.test(s)) throw new Error("This isn't valid Base64");
  s = s.replace(/=+$/, "");
  s += "=".repeat((4 - (s.length % 4)) % 4);
  const binary = atob(s);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

export const encodeBase64 = (text) => bytesToBase64(new TextEncoder().encode(text));
export const encodeBase64Url = (text) => encodeBase64(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

// Accepts both standard Base64 and Base64URL, with or without padding
export function decodeBase64(text) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(base64ToBytes(text));
  } catch (e) {
    if (e instanceof TypeError) throw new Error("Decoded bytes aren't valid UTF-8 text (it may be binary data)");
    throw e;
  }
}

export const encodeUrl = (text) => encodeURIComponent(text);
export function decodeUrl(text) {
  try {
    return decodeURIComponent(String(text).replace(/\+/g, " "));
  } catch (e) {
    throw new Error("This contains an invalid % escape sequence");
  }
}

const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", copy: "©", reg: "®", euro: "€" };

export const encodeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
export function decodeHtml(text) {
  return String(text).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return n <= 0x10ffff ? String.fromCodePoint(n) : whole;
    }
    return NAMED[code.toLowerCase()] ?? whole;
  });
}
