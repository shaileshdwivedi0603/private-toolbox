// Checks HTTP response headers that a person pastes (from curl -I or the
// browser's developer tools) against current security advice. Nothing is
// fetched: only the pasted text is read.

// Parses "Name: value" lines. With several responses (curl -IL follows
// redirects) only the last one counts. Returns [{ name, value }] in order.
export function parseHeaders(text) {
  const blocks = String(text).replace(/\r/g, "").split(/^(?=HTTP\/[\d.]+\s)/m);
  const lines = blocks[blocks.length - 1].split("\n");
  const headers = [];
  let status = null;
  for (const line of lines) {
    if (!line.trim()) continue;
    if (/^HTTP\/[\d.]+\s/.test(line)) { status = line.trim(); continue; }
    if (/^\s/.test(line) && headers.length) { headers[headers.length - 1].value += ` ${line.trim()}`; continue; } // folded line
    const m = /^([!#$%&'*+.^_`|~0-9A-Za-z-]+)\s*:\s?(.*)$/.exec(line);
    if (m) headers.push({ name: m[1], value: m[2].trim() });
  }
  return { status, headers, redirects: blocks.filter((b) => /^HTTP\//.test(b)).length - 1 };
}

// Directives of a Content-Security-Policy: { "script-src": ["'self'", ...], ... }
export function parseCsp(value) {
  const directives = {};
  for (const part of value.split(";")) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name && !(name.toLowerCase() in directives)) directives[name.toLowerCase()] = sources;
  }
  return directives;
}

const ONE_YEAR = 31_536_000, HALF_YEAR = 15_552_000;

// Each check returns findings: { header, level: good|warn|bad|info, message, fix? }
function hsts(get) {
  const v = get("strict-transport-security");
  const fix = "Strict-Transport-Security: max-age=31536000; includeSubDomains";
  if (!v) return [{ header: "Strict-Transport-Security", level: "bad", message: "Missing. Browsers may first connect over plain HTTP, where the connection can be intercepted. (Ignored on plain-HTTP responses; send it over HTTPS.)", fix, key: "hsts" }];
  const age = Number((/max-age\s*=\s*"?(\d+)/i.exec(v) || [])[1]);
  if (!Number.isFinite(age)) return [{ header: "Strict-Transport-Security", level: "bad", message: "No valid max-age, so browsers ignore it.", fix, key: "hsts" }];
  if (age === 0) return [{ header: "Strict-Transport-Security", level: "bad", message: "max-age=0 switches HSTS off.", fix, key: "hsts" }];
  const out = [];
  if (age < HALF_YEAR) out.push({ header: "Strict-Transport-Security", level: "warn", message: `max-age is ${Math.round(age / 86400)} days; at least 180 days (ideally a year, 31536000) is recommended.`, fix, key: "hsts" });
  else out.push({ header: "Strict-Transport-Security", level: "good", message: `HTTPS is enforced for ${age >= ONE_YEAR ? "a year or more" : `${Math.round(age / 86400)} days`}${/includesubdomains/i.test(v) ? ", including subdomains" : ""}${/preload/i.test(v) ? ", and it asks to be preloaded" : ""}.`, key: "hsts" });
  if (!/includesubdomains/i.test(v)) out.push({ header: "Strict-Transport-Security", level: "info", message: "Without includeSubDomains, subdomains aren't covered (add it once every subdomain serves HTTPS)." });
  return out;
}

function csp(get, all) {
  const values = all("content-security-policy");
  const reportOnly = get("content-security-policy-report-only");
  const fix = "Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";
  if (!values.length) {
    return [{ header: "Content-Security-Policy", level: "bad", key: "csp", fix,
      message: reportOnly ? "Only Content-Security-Policy-Report-Only is set: it reports problems but blocks nothing."
        : "Missing. A policy limits where scripts can come from, the main defence against cross-site scripting (XSS)." }];
  }
  const out = [];
  if (values.length > 1) out.push({ header: "Content-Security-Policy", level: "info", message: `${values.length} policies are sent; the browser enforces all of them, so the strictest wins.` });
  const d = parseCsp(values[0]);
  const scripts = d["script-src"] || d["default-src"];
  const problems = [];
  let level = "good";
  if (!scripts) {
    problems.push("neither script-src nor default-src is set, so scripts can load from anywhere");
    level = "bad";
  } else {
    const has = (s) => scripts.some((x) => x.toLowerCase() === s);
    const nonceOrHash = scripts.some((x) => /^'(nonce|sha256|sha384|sha512)-/i.test(x));
    if (has("'unsafe-inline'") && !nonceOrHash && !has("'strict-dynamic'")) { problems.push("'unsafe-inline' lets injected inline scripts run"); level = "bad"; }
    if (scripts.some((x) => ["*", "http:", "https:", "data:"].includes(x.toLowerCase()))) { problems.push(`scripts may load from ${scripts.filter((x) => ["*", "http:", "https:", "data:"].includes(x.toLowerCase())).join(" ")}, which is almost anywhere`); level = "bad"; }
    if (has("'unsafe-eval'")) { problems.push("'unsafe-eval' lets text be run as code"); if (level === "good") level = "warn"; }
  }
  const objects = d["object-src"] || d["default-src"];
  if (!objects || !objects.some((x) => x === "'none'")) { problems.push("object-src isn't 'none' (plugins)"); if (level === "good") level = "warn"; }
  if (!d["base-uri"]) { problems.push("base-uri isn't set, so an injected <base> tag could redirect relative links"); if (level === "good") level = "warn"; }
  out.push({ header: "Content-Security-Policy", key: "csp", level, fix: level === "good" ? undefined : fix,
    message: problems.length ? `Set, but ${problems.join("; ")}.` : "Set, with scripts limited and plugins blocked." });
  return out;
}

function framing(get, all) {
  const xfo = get("x-frame-options");
  const ancestors = all("content-security-policy").map((v) => parseCsp(v)["frame-ancestors"]).find(Boolean);
  const fix = "X-Frame-Options: DENY";
  if (ancestors) return [{ header: "Clickjacking protection", key: "frame", level: "good", message: `CSP frame-ancestors ${ancestors.join(" ")} decides who may show this page in a frame.` }];
  if (!xfo) return [{ header: "Clickjacking protection", key: "frame", level: "bad", fix, message: "Neither X-Frame-Options nor CSP frame-ancestors is set, so any site can show this page in a hidden frame and trick clicks (clickjacking)." }];
  const v = xfo.trim().toUpperCase();
  if (v === "DENY" || v === "SAMEORIGIN") return [{ header: "Clickjacking protection", key: "frame", level: "good", message: `X-Frame-Options: ${v}.` }];
  return [{ header: "Clickjacking protection", key: "frame", level: "warn", fix, message: `X-Frame-Options "${xfo}" isn't understood by current browsers (ALLOW-FROM is obsolete). Use CSP frame-ancestors.` }];
}

function nosniff(get) {
  const v = get("x-content-type-options");
  if (v && v.trim().toLowerCase() === "nosniff") return [{ header: "X-Content-Type-Options", key: "xcto", level: "good", message: "nosniff: browsers won't guess file types, so an uploaded file can't be run as a script." }];
  return [{ header: "X-Content-Type-Options", key: "xcto", level: v ? "bad" : "warn", fix: "X-Content-Type-Options: nosniff",
    message: v ? `"${v}" isn't valid; the only value is nosniff.` : "Missing. Browsers may guess a file's type, which can turn an upload into a script." }];
}

const GOOD_REFERRER = ["no-referrer", "same-origin", "strict-origin", "strict-origin-when-cross-origin"];
function referrer(get) {
  const v = get("referrer-policy");
  const fix = "Referrer-Policy: strict-origin-when-cross-origin";
  if (!v) return [{ header: "Referrer-Policy", key: "referrer", level: "info", fix, message: "Not set. Modern browsers default to strict-origin-when-cross-origin, which is reasonable, but setting it makes it certain." }];
  const last = v.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).pop(); // the last understood value wins
  if (GOOD_REFERRER.includes(last)) return [{ header: "Referrer-Policy", key: "referrer", level: "good", message: `${last}: full page addresses aren't sent to other sites.` }];
  return [{ header: "Referrer-Policy", key: "referrer", level: "warn", fix, message: `${last} sends full page addresses (which can include private links or tokens) to other sites.` }];
}

function permissions(get) {
  const v = get("permissions-policy");
  if (v) return [{ header: "Permissions-Policy", key: "permissions", level: "good", message: "Set, limiting which browser features (camera, location…) the page and its frames can use." }];
  return [{ header: "Permissions-Policy", key: "permissions", level: "info", fix: "Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()",
    message: get("feature-policy") ? "Only the old Feature-Policy name is set; browsers now read Permissions-Policy." : "Not set. Optional: switch off features the site doesn't use." }];
}

function crossOrigin(get) {
  const out = [];
  const coop = get("cross-origin-opener-policy");
  if (coop) out.push({ header: "Cross-Origin-Opener-Policy", level: /same-origin/i.test(coop) ? "good" : "info", message: `${coop}.` });
  else out.push({ header: "Cross-Origin-Opener-Policy", level: "info", fix: "Cross-Origin-Opener-Policy: same-origin", message: "Not set. same-origin isolates the page from windows it opens or is opened by (helps against Spectre-style leaks)." });
  return out;
}

function leaks(headers) {
  const out = [];
  for (const { name, value } of headers) {
    const n = name.toLowerCase();
    if (n === "server" && /\d/.test(value)) out.push({ header: "Server", level: "warn", message: `"${value}" reveals the software version, which helps attackers pick known exploits.` });
    if (["x-powered-by", "x-aspnet-version", "x-aspnetmvc-version"].includes(n)) out.push({ header: name, level: "warn", message: `"${value}" reveals the technology behind the site; remove this header.` });
  }
  return out;
}

function obsolete(get) {
  const out = [];
  const xss = get("x-xss-protection");
  if (xss && xss.trim() !== "0") out.push({ header: "X-XSS-Protection", level: "info", message: "Obsolete: current browsers ignore it, and the old filter could itself cause leaks. Send 0 or remove it, and rely on CSP." });
  if (get("public-key-pins")) out.push({ header: "Public-Key-Pins", level: "warn", message: "HTTP key pinning was removed from browsers and could lock visitors out. Remove it." });
  if (get("expect-ct")) out.push({ header: "Expect-CT", level: "info", message: "Obsolete: certificate transparency is now enforced by browsers. It can be removed." });
  return out;
}

function cookies(headers) {
  const out = [];
  for (const { name, value } of headers) {
    if (name.toLowerCase() !== "set-cookie") continue;
    const cookie = value.split(";")[0].split("=")[0].trim();
    const attrs = value.split(";").slice(1).map((a) => a.trim().toLowerCase());
    const has = (a) => attrs.some((x) => x === a || x.startsWith(`${a}=`));
    const same = (attrs.find((x) => x.startsWith("samesite=")) || "").split("=")[1];
    const problems = [];
    let level = "good";
    if (!has("secure")) { problems.push("no Secure (it can be sent over plain HTTP)"); level = "warn"; }
    if (!has("httponly")) problems.push("no HttpOnly (scripts can read it; fine only if they must)");
    if (!same) problems.push("no SameSite (browsers treat it as Lax)");
    if (same === "none" && !has("secure")) { problems.push("SameSite=None without Secure is rejected by browsers"); level = "bad"; }
    if (/^__(Secure|Host)-/.test(cookie) && !has("secure")) { problems.push(`the ${cookie.split("-")[0]}- prefix requires Secure`); level = "bad"; }
    if (problems.length && level === "good") level = "info";
    out.push({ header: `Set-Cookie: ${cookie}`, level, message: problems.length ? `${problems.join("; ")}.` : "Secure, HttpOnly and SameSite are all set." });
  }
  return out;
}

function cors(get) {
  const origin = get("access-control-allow-origin");
  if (!origin) return [];
  const credentials = /^true$/i.test(get("access-control-allow-credentials") || "");
  if (origin.trim() === "null") return [{ header: "Access-Control-Allow-Origin", level: "bad", message: '"null" can be sent by sandboxed frames and local files, so it effectively trusts anyone.' }];
  if (origin.trim() === "*") {
    return [{ header: "Access-Control-Allow-Origin", level: credentials ? "bad" : "info",
      message: credentials ? "* together with Allow-Credentials: true is a misconfiguration (browsers refuse it); an origin is probably being reflected elsewhere."
        : "* lets any website read these responses. Fine for public data, not for anything private." }];
  }
  return [{ header: "Access-Control-Allow-Origin", level: "info", message: `Only ${origin} may read responses from other sites${credentials ? ", with cookies" : ""}. Check that it isn't simply copied from the request's Origin.` }];
}

// Main headers and their weight in the score (out of 100)
const WEIGHTS = { hsts: 25, csp: 25, frame: 15, xcto: 15, referrer: 10, permissions: 10 };

/** Checks pasted headers; returns { status, headers, findings, score, grade }. */
export function checkHeaders(text) {
  const parsed = parseHeaders(text);
  if (!parsed.headers.length) throw new Error("No headers found. Paste lines like “Strict-Transport-Security: max-age=31536000”.");
  const all = (n) => parsed.headers.filter((h) => h.name.toLowerCase() === n).map((h) => h.value);
  const get = (n) => all(n).join(", ") || null;
  const findings = [
    ...hsts(get), ...csp(get, all), ...framing(get, all), ...nosniff(get), ...referrer(get), ...permissions(get),
    ...crossOrigin(get), ...cookies(parsed.headers), ...cors(get), ...leaks(parsed.headers), ...obsolete(get),
  ];
  let score = 0;
  for (const f of findings) {
    if (f.key in WEIGHTS) score += WEIGHTS[f.key] * (f.level === "good" ? 1 : f.level === "warn" || f.key === "referrer" && f.level === "info" ? 0.5 : 0);
    else if (f.level === "warn") score -= 5;
    else if (f.level === "bad") score -= 10;
  }
  score = Math.max(0, Math.min(100, Math.round(score)));
  const grade = score >= 95 ? "A+" : score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : score >= 40 ? "D" : "F";
  return { ...parsed, findings, score, grade };
}

/** The fixes for every finding that has one, one header per line. */
export const suggestedHeaders = (findings) => [...new Set(findings.filter((f) => f.fix && f.level !== "good").map((f) => f.fix))];
