// "Paste anything": works out what a pasted value is and which tool handles it.
// Returns suggestions, best first: [{ slug, label, options }]. Runs locally;
// the text is only inspected, never stored or sent.
import { parseCron } from "./cron.js";
import { decodeBase64 } from "./encode.js";
import { decodeJwt } from "./jwt.js";
import { parseCidr } from "./cidr.js";
import { findStatus } from "./reference.js";

const looksPrintable = (s) => s.length > 0 && !/[\u0000-\u0008\u000e-\u001f]/.test(s);

function tryJson(text) {
  if (!/^[[{]/.test(text)) return false;
  try { JSON.parse(text); return true; } catch (e) { return false; }
}

// key: value lines, at least two of them, and not JSON
const looksYaml = (text) => (text.match(/^\s*(- )?[\w.-]+:(\s|$)/gm) || []).length >= 2 && !/^[[{]/.test(text);

// HTTP response headers: a status line, or several Name: value lines including a well-known response header
const RESPONSE_HEADERS = /^(strict-transport-security|content-security-policy|x-frame-options|x-content-type-options|set-cookie|server|referrer-policy|cache-control|content-type):/im;
const looksLikeHeaders = (text) => /^HTTP\/[\d.]+ \d{3}/.test(text)
  || ((text.match(/^[A-Za-z][\w-]*: \S/gm) || []).length >= 2 && RESPONSE_HEADERS.test(text) && /^[A-Za-z][\w-]*-[\w-]*: /m.test(text));

// Several lines with the same number of commas or tabs (at least one)
function looksCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return false;
  return [",", "\t"].some((d) => {
    const n = lines[0].split(d).length - 1;
    return n >= 1 && lines.every((l) => l.split(d).length - 1 === n);
  });
}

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
  if (/^(apiVersion|kind):/m.test(text) && /^kind:\s*\w+/m.test(text) && /^apiVersion:/m.test(text)) add("k8s", "a Kubernetes manifest");
  if (looksLikeHeaders(text)) add("headers", "HTTP response headers");
  if (tryJson(text)) add("json", "JSON", { action: "format" });
  if (oneLine) {
    try { parseCron(text); add("cron", "a cron expression"); } catch (e) { /* not cron */ }
    if (/^(cron|rate)\(.*\)$/i.test(text)) {
      try { parseCron(text, "aws"); add("cron", "an AWS EventBridge schedule", { dialect: "aws" }); } catch (e) { /* invalid */ }
    }
    if (/^\S+( \S+){5,6}$/.test(text)) {
      try { parseCron(text, "quartz"); add("cron", "a Quartz cron expression", { dialect: "quartz" }); } catch (e) { /* not Quartz */ }
    }
    if (/^\{?(urn:uuid:)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\}?$/i.test(text) || /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(text)) {
      add("uuid", /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(text) ? "a ULID" : "a UUID");
    }
    if (/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(text) || /^(rgb|hsl|hwb|oklch|lab|lch)a?\(.*\)$/i.test(text)) add("color", "a color");
    if (/^-?0x[0-9a-f_]+$/i.test(text) || /^-?0b[01_]+$/i.test(text) || /^-?0o[0-7_]+$/i.test(text)) add("base", "a number in another base");
    if (/^[1-5]\d\d$/.test(text) && findStatus(text).some((s) => String(s.code) === text)) add("http-ports", "an HTTP status code");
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
  if (/^<(\?xml|[A-Za-z][\w:.-]*[\s>/])/.test(text) && text.endsWith(">") && !/^<!doctype html|^<html/i.test(text)) add("xml", "XML");
  if (/^(select|with|insert\s+into|update|delete\s+from|create\s+(table|view|index))\b/i.test(text) && /\b(from|into|set|table|view|index|as)\b/i.test(text)) add("sql", "a SQL query");
  if (/^\s*\[{1,2}[\w."' -]+\]{1,2}\s*$/m.test(text) && /^\s*[\w."-]+\s*=\s*\S/m.test(text)) add("toml", "TOML");
  if (looksYaml(text) && !found.some((f) => f.slug === "headers")) add("json", "YAML", { action: "to-json" });
  if (!oneLine && !found.length && looksCsv(text)) {
    add("csv", "CSV or spreadsheet cells");
    add("markdown-table", "spreadsheet cells");
  }
  return found;
}
