// "Paste anything": works out what a pasted value is and which tool handles it.
// Returns suggestions, best first: [{ slug, label, options }]. Runs locally;
// the text is only inspected, never stored or sent.
import { parseCron } from "./cron.js";
import { decodeBase64 } from "./encode.js";
import { decodeJwt } from "./jwt.js";
import { parseCidr } from "./cidr.js";

const looksPrintable = (s) => s.length > 0 && !/[\u0000-\u0008\u000e-\u001f]/.test(s);

function tryJson(text) {
  if (!/^[[{]/.test(text)) return false;
  try { JSON.parse(text); return true; } catch (e) { return false; }
}

// key: value lines, at least two of them, and not JSON
const looksYaml = (text) => (text.match(/^\s*(- )?[\w.-]+:(\s|$)/gm) || []).length >= 2 && !/^[[{]/.test(text);

export function detect(input) {
  const text = String(input).trim();
  const found = [];
  const add = (slug, label, options = {}) => {
    if (!found.some((f) => f.slug === slug)) found.push({ slug, label, options });
  };
  if (!text) return found;
  const oneLine = !text.includes("\n");

  // Most specific first
  if (/^(Bearer\s+)?eyJ[\w-]*\.[\w-]+\.[\w-]*$/.test(text)) {
    try { decodeJwt(text); add("jwt", "a JSON Web Token (JWT)"); } catch (e) { /* not a real JWT */ }
  }
  if (tryJson(text)) add("json", "JSON", { action: "format" });
  if (oneLine) {
    try { parseCron(text); add("cron", "a cron expression"); } catch (e) { /* not cron */ }
    if (/^\d{1,3}(\.\d{1,3}){3}(\/\d{1,2})?$/.test(text)) {
      try { parseCidr(text); add("cidr", text.includes("/") ? "a CIDR block" : "an IPv4 address"); } catch (e) { /* invalid */ }
    }
    if (/^\d{10}(\d{3}|\d{6}|\d{9})?$/.test(text)) add("timestamp", "a Unix timestamp");
    if (/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(text)) add("timestamp", "a date");
    if (/^(\d{2,3}(\.\d+)?)\s*%$/.test(text) || /^9\d\.\d+$/.test(text)) add("slo", "an availability target");
    if (/^([a-f0-9]{40}|[a-f0-9]{64}|[a-f0-9]{96}|[a-f0-9]{128})$/i.test(text)) add("hash", "a SHA hash (checksum)", { verify: true });
    if (/^https?:\/\/\S+$/i.test(text)) add("qr", "a link");
    if (/%[0-9a-f]{2}/i.test(text)) {
      try { if (decodeURIComponent(text) !== text) add("encode", "URL-encoded text", { mode: "url", action: "decode" }); } catch (e) { /* bad escape */ }
    }
    if (text.length >= 8 && /^[A-Za-z0-9+/_-]+={0,2}$/.test(text) && !/^\d+$/.test(text)) {
      try { if (looksPrintable(decodeBase64(text))) add("encode", "Base64 text", { mode: "base64", action: "decode" }); } catch (e) { /* not base64 */ }
    }
  }
  if (looksYaml(text)) add("json", "YAML", { action: "to-json" });
  return found;
}
