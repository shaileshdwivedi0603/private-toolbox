// Unit tests for the logic modules. Runs in the browser (tests/index.html).
import { parseCron, describeCron, nextRuns, convertCron, cronNotes, CronError } from "../assets/js/lib/cron.js";
import { parseCidr, intToIp, contains, ipToInt } from "../assets/js/lib/cidr.js";
import { diffLines, summarize } from "../assets/js/lib/diff.js";
import { allowedDowntime, errorBudget, formatDuration, parseDuration } from "../assets/js/lib/slo.js";
import { encodeBase64, decodeBase64, encodeBase64Url, encodeUrl, decodeUrl, encodeHtml, decodeHtml } from "../assets/js/lib/encode.js";
import { decodeJwt } from "../assets/js/lib/jwt.js";
import { parseTimestamp, inZone } from "../assets/js/lib/time.js";
import { parsePageRanges } from "../assets/js/lib/pages.js";
import { detect } from "../assets/js/lib/detect.js";
import { codepageLabel, rtfToHtml } from "../assets/js/lib/rtf.js";
import { readMsg, buildEmailDocument } from "../assets/js/lib/email.js";
import { readEml, isOutlookMsg, decodeHeader, parseParams, parseAddresses } from "../assets/js/lib/mime.js";
import { burnRate, parseErrorRate, alertThresholds, prometheusRules } from "../assets/js/lib/slo.js";
import { checkHeaders, parseHeaders, suggestedHeaders } from "../assets/js/lib/headers.js";
import { checkManifests, splitDocuments } from "../assets/js/lib/k8s.js";
import { parseCsv, toCsv, csvToJson, jsonToCsv, detectDelimiter, toMarkdownTable, parseMarkdownTable } from "../assets/js/lib/csv.js";
import { uuidv4, uuidv7, ulid, inspectId } from "../assets/js/lib/ids.js";
import { makePassword, makeSecret, randomBelow, entropyBits } from "../assets/js/lib/passwords.js";
import { countText, smsParts, splitWords, CASES, convertCase, topWords, lorem } from "../assets/js/lib/text.js";
import { parseNumber, toBase, twosComplement, asSigned, group } from "../assets/js/lib/base.js";
import { convert, formatNumber } from "../assets/js/lib/units.js";
import { parseColor, formats, contrast, readableVariant, rgbToOklch } from "../assets/js/lib/color.js";
import { findStatus, findPorts } from "../assets/js/lib/reference.js";
import { numberText, placeText, placeWatermark, toPage, layoutImage, jpegOrientation } from "../assets/js/lib/pdfstamp.js";
import { formatXml } from "../assets/js/lib/xml.js";
import { formatSql, minifySql } from "../assets/js/lib/sql.js";
import { parseToml, toToml } from "../assets/js/lib/toml.js";
import { query as jsonPath, parsePath } from "../assets/js/lib/jsonpath.js";
import { validate } from "../assets/js/lib/jsonschema.js";
import { parseMarkdown, toHtml } from "../assets/js/lib/markdown.js";
import { makeZip, crc32 } from "../assets/js/lib/zip.js";
import { describeQr } from "../assets/js/lib/qrcontent.js";
import { MSG_FIXTURES } from "./fixtures/msg.js";
import { EML_FIXTURES } from "./fixtures/eml.js";

const msgBuffer = (name) => Uint8Array.from(atob(MSG_FIXTURES[name]), (c) => c.charCodeAt(0)).buffer;
const emlBuffer = (name) => Uint8Array.from(atob(EML_FIXTURES[name]), (c) => c.charCodeAt(0)).buffer;

export const tests = [];
const test = (name, fn) => tests.push({ name, fn });

function eq(actual, expected, what = "") {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${what} expected ${e}, got ${a}`);
}
function throws(fn, pattern) {
  try { fn(); } catch (e) {
    if (pattern && !pattern.test(e.message)) throw new Error(`threw "${e.message}", expected ${pattern}`);
    return;
  }
  throw new Error("expected an error, but none was thrown");
}
const iso = (dates) => dates.map((d) => d.toISOString().slice(0, 16));

// ---------- cron ----------
test("cron: parses lists, ranges, steps and names", () => {
  const c = parseCron("0,30 9-17/2 * JAN-MAR mon-fri");
  eq([...c.minute], [0, 30]);
  eq([...c.hour], [9, 11, 13, 15, 17]);
  eq([...c.month], [1, 2, 3]);
  eq([...c.dow], [1, 2, 3, 4, 5]);
});
test("cron: 7 means Sunday, and 5/10 runs to the end of the range", () => {
  eq([...parseCron("* * * * 7").dow], [0]);
  eq([...parseCron("5/20 * * * *").minute], [5, 25, 45]);
});
test("cron: macros expand", () => {
  eq(describeCron("@daily"), describeCron("0 0 * * *"));
  eq([...parseCron("@hourly").minute], [0]);
});
test("cron: clear errors", () => {
  throws(() => parseCron("60 * * * *"), /Minute: 60 is out of range \(0-59\)/);
  throws(() => parseCron("* * * *"), /Expected 5 fields/);
  throws(() => parseCron("0 0 * * * *"), /found 6/);
  throws(() => parseCron("*/0 * * * *"), /step/);
  throws(() => parseCron("* * * * FRI-MON"), /goes backwards/);
  throws(() => parseCron("@reboot"), /start-up/);
  throws(() => parseCron("* * * FOO *"), /not a valid value/);
  if (!(safeError(() => parseCron("x")) instanceof CronError)) throw new Error("should be a CronError");
});
function safeError(fn) { try { fn(); } catch (e) { return e; } return null; }

test("cron: descriptions", () => {
  eq(describeCron("* * * * *"), "Every minute.");
  eq(describeCron("*/5 * * * *"), "Every 5 minutes.");
  eq(describeCron("30 9 * * *"), "At 09:30.");
  eq(describeCron("0 9,17 * * 1-5"), "At 09:00 and 17:00, on Monday through Friday.");
  eq(describeCron("0 * * * *"), "At the start of every hour.");
  eq(describeCron("15 */2 * * *"), "At minute 15 of every 2nd hour.");
  eq(describeCron("*/10 9-17 * * *"), "Every 10 minutes, between 09:00 and 17:59.");
  eq(describeCron("0 0 1 * *"), "At 00:00, on day 1 of the month.");
  eq(describeCron("0 0 1,15 * 1"), "At 00:00, on days 1 and 15 of the month, or on Monday.");
  eq(describeCron("0 0 1 1,4,7,10 *"), "At 00:00, on day 1 of the month, in January, April, July and October.");
  eq(describeCron("0 12 * * 0,6"), "At 12:00, on Sunday and Saturday.");
});
test("cron: next runs (UTC)", () => {
  const from = new Date("2026-12-07T10:07:30Z");
  eq(iso(nextRuns("*/15 * * * *", from, 3, { utc: true })), ["2026-12-07T10:15", "2026-12-07T10:30", "2026-12-07T10:45"]);
  eq(iso(nextRuns("0 9 * * 1-5", from, 3, { utc: true })), ["2026-12-08T09:00", "2026-12-09T09:00", "2026-12-10T09:00"]);
  // 2026-12-07 is a Monday; 0 0 1 * 1 = 1st of the month OR any Monday
  eq(iso(nextRuns("0 0 1 * 1", from, 3, { utc: true })), ["2026-12-14T00:00", "2026-12-21T00:00", "2026-12-28T00:00"]);
});
test("cron: rare and impossible schedules", () => {
  const from = new Date("2026-12-07T10:00:00Z");
  eq(iso(nextRuns("0 0 29 2 *", from, 2, { utc: true })), ["2028-02-29T00:00", "2032-02-29T00:00"]);
  eq(nextRuns("0 0 31 2 *", from, 1, { utc: true }).length, 0); // February 31st never comes
});
test("cron: next runs in local time are whole minutes in the future", () => {
  const from = new Date();
  const runs = nextRuns("* * * * *", from, 5);
  eq(runs.length, 5);
  runs.forEach((r, i) => {
    if (r <= from || r.getSeconds() !== 0) throw new Error(`run ${i} is ${r}`);
    if (i && r - runs[i - 1] !== 60_000) throw new Error("runs should be one minute apart");
  });
});
test("cron formats: each format's rules and errors", () => {
  eq([...parseCron("cron(0 9 ? * 2-6 *)", "aws").dow], [1, 2, 3, 4, 5]); // AWS: 1 = Sunday
  eq([...parseCron("0 0 9 ? * MON-FRI", "quartz").dow], [1, 2, 3, 4, 5]); // Quartz year is optional
  eq([...parseCron("'30 5 * * 1,3'", "github").minute], [30]); // quotes from a workflow file
  eq([...parseCron("0 0 ? * *", "k8s").dom].length, 31);
  throws(() => parseCron("cron(0 9 * * MON *)", "aws"), /needs \? in day-of-month or day-of-week/);
  throws(() => parseCron("cron(0 9 ? * ? *)", "aws"), /Only one/);
  throws(() => parseCron("0 9 * * 1-5", "aws"), /found 5.*standard cron/);
  throws(() => parseCron("0 0 9 * * ?"), /found 6.*Quartz/);
  throws(() => parseCron("* * * * 7", "k8s"), /Use 0 or SUN/);
  throws(() => parseCron("cron(0 9 ? * 0 *)", "aws"), /1 is Sunday/);
  throws(() => parseCron("CRON_TZ=UTC 0 * * * *", "k8s"), /spec\.timeZone/);
  throws(() => parseCron("@daily", "github"), /doesn't accept @/);
  throws(() => parseCron("0 0 L * *"), /works in Quartz and AWS/);
  throws(() => parseCron("rate(1 minutes)", "aws"), /singular/);
});
test("cron formats: descriptions with seconds, years and L, W, #", () => {
  eq(describeCron("0 0 12 L * ?", "quartz"), "At 12:00, on the last day of the month.");
  eq(describeCron("cron(0 9 ? * 6L *)", "aws"), "At 09:00, on the last Friday of the month.");
  eq(describeCron("cron(0 9 ? * 2#1 *)", "aws"), "At 09:00, on the first Monday of the month.");
  eq(describeCron("0 0 9 15W * ?", "quartz"), "At 09:00, on the weekday (Monday to Friday) nearest day 15 of the month.");
  eq(describeCron("*/20 * * * * ?", "quartz"), "Every 20 seconds.");
  eq(describeCron("30 0 9 * * ?", "quartz"), "At 09:00:30.");
  eq(describeCron("0 0/15 9-17 ? * MON-FRI", "quartz"), "Every 15 minutes, between 09:00 and 17:59, on Monday through Friday.");
  eq(describeCron("cron(0 0 1 1 ? 2030-2032)", "aws"), "At 00:00, on day 1 of the month, in January, in 2030 through 2032.");
  eq(describeCron("rate(5 minutes)", "aws"), "Every 5 minutes, counted from when the rule is created.");
});
test("cron formats: next runs with L, W, #, seconds and years (UTC)", () => {
  const from = new Date("2026-12-07T10:07:30Z"); // a Monday
  const utc = (dialect) => ({ utc: true, dialect });
  eq(iso(nextRuns("0 0 12 L * ?", from, 2, utc("quartz"))), ["2026-12-31T12:00", "2027-01-31T12:00"]);
  eq(iso(nextRuns("cron(0 9 ? * 6L *)", from, 2, utc("aws"))), ["2026-12-25T09:00", "2027-01-29T09:00"]);
  eq(iso(nextRuns("cron(0 9 ? * 2#1 *)", from, 2, utc("aws"))), ["2027-01-04T09:00", "2027-02-01T09:00"]);
  eq(iso(nextRuns("0 0 9 LW * ?", from, 2, utc("quartz"))), ["2026-12-31T09:00", "2027-01-29T09:00"]);
  eq(nextRuns("*/20 * * * * ?", from, 3, utc("quartz")).map((d) => d.toISOString().slice(11, 19)), ["10:07:40", "10:08:00", "10:08:20"]);
  eq(iso(nextRuns("cron(0 0 1 1 ? 2030)", from, 3, utc("aws"))), ["2030-01-01T00:00"]);
  eq(nextRuns("rate(5 minutes)", from, 3, utc("aws")), []);
});
test("cron formats: converting between formats", () => {
  eq(convertCron("0 9 * * 1-5", "unix", "aws"), "cron(0 9 ? * MON-FRI *)");
  eq(convertCron("*/15 * * * *", "unix", "quartz"), "0 0/15 * * * ?");
  eq(convertCron("0 0/15 9-17 ? * MON-FRI", "quartz", "github"), "*/15 9-17 * * MON-FRI");
  eq(convertCron("@daily", "unix", "aws"), "cron(0 0 * * ? *)");
  eq(convertCron("5/10 * * * *", "unix", "github"), "5-59/10 * * * *");
  eq(convertCron("cron(0 9 ? * 6L *)", "aws", "quartz"), "0 0 9 ? * 6L");
  throws(() => convertCron("0 0 1,15 * 1", "unix", "aws"), /two schedules/);
  throws(() => convertCron("0 0 12 L * ?", "quartz", "unix"), /no L, W or #/);
  throws(() => convertCron("*/20 * * * * ?", "quartz", "k8s"), /no seconds/);
});
test("cron formats: notes on time zones and limits", () => {
  const github = cronNotes("* * * * *", "github").join(" ");
  if (!github.includes("UTC") || !github.includes("at most once every 5 minutes; this asks for every minute")) throw new Error(github);
  if (!cronNotes("0 0 1 * 1", "unix").join(" ").includes("EITHER")) throw new Error("no either-day note");
  if (cronNotes("0 0 1 * *", "unix").join(" ").includes("EITHER")) throw new Error("unexpected either-day note");
});

// ---------- CIDR ----------
test("cidr: /24", () => {
  const r = parseCidr("192.168.1.77/24");
  eq([intToIp(r.network), intToIp(r.broadcast), intToIp(r.mask), intToIp(r.wildcard)],
    ["192.168.1.0", "192.168.1.255", "255.255.255.0", "0.0.0.255"]);
  eq([r.total, r.usable, intToIp(r.firstHost), intToIp(r.lastHost)], [256, 254, "192.168.1.1", "192.168.1.254"]);
  eq([r.hostBitsSet, r.type], [true, "Private (RFC 1918)"]);
});
test("cidr: edge prefixes /0, /31, /32 and mask notation", () => {
  eq(parseCidr("0.0.0.0/0").total, 4294967296);
  const p31 = parseCidr("10.0.0.0/31");
  eq([p31.usable, intToIp(p31.firstHost), intToIp(p31.lastHost)], [2, "10.0.0.0", "10.0.0.1"]);
  eq(parseCidr("8.8.8.8").usable, 1);
  eq(parseCidr("8.8.8.8").type, "Public");
  eq(parseCidr("10.20.30.40 255.255.240.0").prefix, 20);
});
test("cidr: contains and errors", () => {
  eq(contains("10.0.0.0/8", "10.200.1.1"), true);
  eq(contains("10.0.0.0/8", "11.0.0.1"), false);
  eq(ipToInt("255.255.255.255"), 4294967295);
  throws(() => parseCidr("10.0.0.256/8"), /not a valid IPv4/);
  throws(() => parseCidr("10.0.0.0/33"), /prefix/);
  throws(() => parseCidr("10.0.0.0 255.0.255.0"), /subnet mask/);
});

// ---------- diff ----------
test("diff: additions, deletions, unchanged", () => {
  const d = diffLines("a\nb\nc\nd", "a\nc\nd\ne");
  eq(d.map((x) => x.type[0] + x.text), ["ea", "db", "ec", "ed", "ae"]);
  eq(summarize(d), { added: 1, removed: 1, unchanged: 3 });
});
test("diff: empty sides and identical texts", () => {
  eq(diffLines("", "").length, 0);
  eq(diffLines("", "x\ny").map((x) => x.type), ["add", "add"]);
  eq(diffLines("x\ny\n", "x\ny").map((x) => x.type), ["equal", "equal"]);
});
test("diff: ignore whitespace option", () => {
  eq(summarize(diffLines("a  b\nc", "a b\nc", { ignoreWhitespace: true })).unchanged, 2);
  eq(summarize(diffLines("a  b\nc", "a b\nc")).unchanged, 1);
});
test("diff: line numbers", () => {
  const d = diffLines("one\ntwo", "zero\none\ntwo");
  eq(d.map((x) => [x.type, x.aLine ?? null, x.bLine ?? null]),
    [["add", null, 1], ["equal", 1, 2], ["equal", 2, 3]]);
});
test("diff: larger input stays correct", () => {
  const a = Array.from({ length: 2000 }, (_, i) => `line ${i}`).join("\n");
  const b = a.replace("line 500\n", "").replace("line 1500", "line 1500 changed");
  eq(summarize(diffLines(a, b)), { added: 1, removed: 2, unchanged: 1998 });
});

// ---------- SLO ----------
test("slo: allowed downtime", () => {
  eq(Math.round(allowedDowntime(99.9, 30 * 86400)), 2592);
  eq(formatDuration(allowedDowntime(99.9, 30 * 86400)), "43m 12s");
  eq(formatDuration(allowedDowntime(99.99, 365 * 86400)), "52m 34s");
  eq(formatDuration(allowedDowntime(99, 365 * 86400)), "3d 15h 36m");
  throws(() => allowedDowntime(100, 1), /between 0 and 100/);
});
test("slo: error budget and durations", () => {
  const b = errorBudget(99.9, 30 * 86400, 1296);
  eq([Math.round(b.remaining), Math.round(b.remainingPercent), b.breached], [1296, 50, false]);
  eq(errorBudget(99.9, 30 * 86400, 3000).breached, true);
  eq(parseDuration("1h 30m"), 5400);
  eq(parseDuration("45"), 2700);
  eq(formatDuration(0.25), "250 ms");
  throws(() => parseDuration("ten minutes"), /Couldn't read/);
});

// ---------- encoding ----------
test("encode: Base64 round-trips UTF-8", () => {
  eq(encodeBase64("héllo 👋"), "aMOpbGxvIPCfkYs=");
  eq(decodeBase64("aMOpbGxvIPCfkYs="), "héllo 👋");
  eq(encodeBase64Url("??>"), "Pz8-");
  eq(decodeBase64("Pz8-"), "??>");
  eq(decodeBase64("aGk"), "hi"); // missing padding
  throws(() => decodeBase64("not base64!"), /valid Base64/);
  throws(() => decodeBase64("/w=="), /UTF-8/);
});
test("encode: URL and HTML", () => {
  eq(encodeUrl("a b&c=d/é"), "a%20b%26c%3Dd%2F%C3%A9");
  eq(decodeUrl("a+b%26c"), "a b&c");
  throws(() => decodeUrl("%E0%A4%A"), /invalid %/);
  eq(encodeHtml(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  eq(decodeHtml("&lt;p&gt; &#169; &#x1F600; &unknown;"), "<p> © 😀 &unknown;");
});

// ---------- JWT ----------
// header {"alg":"HS256","typ":"JWT"}, payload {"sub":"123","name":"Ada","iat":1700000000,"exp":1700003600}
const TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9." +
  "eyJzdWIiOiIxMjMiLCJuYW1lIjoiQWRhIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjE3MDAwMDM2MDB9.sig";
test("jwt: decodes header, payload and times", () => {
  const r = decodeJwt(`Bearer ${TOKEN}`, new Date("2023-11-14T22:30:00Z"));
  eq(r.header, { alg: "HS256", typ: "JWT" });
  eq(r.payload.name, "Ada");
  eq(r.times.exp.toISOString(), "2023-11-14T23:13:20.000Z");
  eq([r.expired, r.unsigned], [false, false]);
  eq(decodeJwt(TOKEN, new Date("2024-01-01")).expired, true);
});
test("jwt: errors", () => {
  throws(() => decodeJwt("abc"), /3 parts/);
  throws(() => decodeJwt("a.b.c.d.e"), /encrypted/);
  throws(() => decodeJwt("e30.bm90IGpzb24.x"), /payload decodes, but isn't valid JSON/);
});

// ---------- "Paste anything" detection ----------
test("detect: recognises each kind of pasted value", () => {
  const first = (text) => { const f = detect(text)[0]; return f ? [f.slug, f.options] : null; };
  eq(first(TOKEN), ["jwt", {}]);
  eq(first(`Bearer ${TOKEN}`), ["jwt", {}]);
  eq(first('{"a": [1, 2]}'), ["json", { action: "format" }]);
  eq(first("name: web\nreplicas: 3"), ["json", { action: "to-json" }]);
  eq(first("*/5 * * * *"), ["cron", {}]);
  eq(first("@daily"), ["cron", {}]);
  eq(first("10.0.0.0/8"), ["cidr", {}]);
  eq(first("1700000000"), ["timestamp", {}]);
  eq(first("2026-12-07T14:30:00Z"), ["timestamp", {}]);
  eq(first("99.95%"), ["slo", {}]);
  eq(first("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"), ["hash", { verify: true }]);
  eq(first("https://example.com/a?b=1"), ["qr", {}]);
  eq(first("aGVsbG8gd29ybGQ="), ["encode", { mode: "base64", action: "decode" }]);
  eq(first("a%20b%26c"), ["encode", { mode: "url", action: "decode" }]);
});
test("detect: the newer tools", () => {
  const first = (text) => { const f = detect(text)[0]; return f ? [f.slug, f.options] : null; };
  eq(first("cron(0 9 ? * MON-FRI *)"), ["cron", { dialect: "aws" }]);
  eq(first("0 0/15 * * * ?"), ["cron", { dialect: "quartz" }]);
  eq(first("apiVersion: v1\nkind: Service\nmetadata:\n  name: web"), ["k8s", {}]);
  eq(first("HTTP/2 200\ncontent-type: text/html"), ["headers", {}]);
  eq(first("content-type: text/html\nstrict-transport-security: max-age=1\nx-frame-options: DENY"), ["headers", {}]);
  eq(first("f47ac10b-58cc-4372-a567-0e02b2c3d479"), ["uuid", {}]);
  eq(first("01ARZ3NDEKTSV4RRFFQ69G5FAV"), ["uuid", {}]);
  eq(first("#1f6feb"), ["color", {}]);
  eq(first("0xff"), ["base", {}]);
  eq(first("503"), ["http-ports", {}]);
  eq(first("name,city\nAsha,Pune\nRavi,Delhi"), ["csv", {}]);
});
test("detect: no guess for ordinary text, invalid JSON or empty input", () => {
  eq(detect("hello there, how are you?"), []);
  eq(detect("{not json"), []);
  eq(detect("   "), []);
  eq(detect("60 * * * *").some((f) => f.slug === "cron"), false); // minute 60 is invalid
});

// ---------- Outlook MSG → PDF ----------
test("rtf: code pages map to decoder labels", () => {
  eq([932, 50220, 936, 949, 950, 1251, 1252, 20127, 28592].map(codepageLabel),
    ["shift_jis", "shift_jis", "gbk", "euc-kr", "big5", "windows-1251", "windows-1252", "windows-1252", "iso-8859-2"]);
});
test("rtf: unwraps encapsulated HTML, per-font character sets, and skips RTF-only text", () => {
  const rtf = String.raw`{\rtf1\ansi\ansicpg1252\fromhtml1 \deff0{\fonttbl{\f0 Arial;}{\f1\fcharset134 SimSun;}}` +
    String.raw`{\*\htmltag19 <html>}{\*\htmltag50 <body>}caf\'e9 \htmlrtf ignored\htmlrtf0  {\f1 \'c4\'e3}` +
    "\\u8364?" + // written as a normal string: the six characters 荤, then the fallback "?"
    String.raw`{\*\mhtmltag58 not this}{\*\htmltag58 </body>}}`;
  eq(rtfToHtml(new TextEncoder().encode(rtf)), "<html><body>café  你€</body>");
  eq(rtfToHtml(new TextEncoder().encode(String.raw`{\rtf1\ansi plain}`)), null);
});
test("msg: reads subject, people, date, bodies and attachments from real Outlook files", () => {
  const t = readMsg(msgBuffer("test1.msg"));
  eq([t.subject, t.text, t.date.toISOString()], ["title", "body\r\n", "2019-03-05T07:22:17.000Z"]);
  eq([t.to, t.cc], [[{ name: "to@example.com", email: "to@example.com" }], [{ name: "cc@example.com", email: "cc@example.com" }]]);

  const cjk = readMsg(msgBuffer("Hello +CJK.msg"));
  for (const word of ["你好", "こんにちは", "안녕하세요"]) {
    if (!cjk.text.includes(word) || !cjk.html.includes(word)) throw new Error(`"${word}" missing from text or HTML`);
  }
  const jp = readMsg(msgBuffer("nonUnicodeCP932.msg")); // legacy Japanese character set
  eq([jp.subject, jp.encoding], ["日本語 Non Unicode タイトル", "shift_jis"]);

  const inline = readMsg(msgBuffer("attachAndInline.msg"));
  eq(inline.attachments.map((a) => [a.name, a.size, a.hidden, a.contentId]),
    [["attach.png", 1558, false, ""], ["image001.png", 809, true, "image001.png@01D78380.EF6DC500"]]);
  if (!inline.html.includes('src="cid:image001.png@01D78380.EF6DC500"')) throw new Error("inline image reference lost");
  eq(inline.attachments[0].bytes().length, 1558);

  const links = readMsg(msgBuffer("htmlLink.msg"));
  if (!links.html.includes('<a href="https://google.com/">')) throw new Error("link lost");

  const nested = readMsg(msgBuffer("msgInMsg.msg"));
  eq(nested.attachments.map((a) => a.embedded), [true, false]);
  throws(() => readMsg(new TextEncoder().encode("not an email").buffer), /Outlook/);
});
test("msg: the printable document strips scripts and remote images, and keeps inline ones", async () => {
  const email = {
    subject: "Hi <b>there</b>", from: { name: "Ada", email: "ada@example.com" },
    to: [{ name: "", email: "bob@example.com" }], cc: [], bcc: [], date: null, text: "", attachments: [],
    html: `<html><head><script>alert(1)</script><meta http-equiv="refresh" content="0;url=https://evil.example"></head>
      <body onload="x()"><p>Hello</p><a href="javascript:alert(1)">bad</a><img src="https://tracker.example/p.gif">
      <img src="//cdn.example/x.png"><img src="cid:logo@1"><form action="https://x"><input></form></body></html>`,
  };
  const before = window.__cspViolations.length;
  const { html, remoteImages } = buildEmailDocument(email, { stylesheet: "x.css", imageUrl: (cid) => (cid === "logo@1" ? "blob:local" : null) });
  await new Promise((r) => setTimeout(r, 50)); // violation events are delivered asynchronously
  if (window.__cspViolations.length !== before) throw new Error("parsing the email triggered a policy violation");
  eq(remoteImages, 2);
  for (const bad of ["<script", "onload", "javascript:", "tracker.example", "cdn.example", "<form", "http-equiv"]) {
    if (html.includes(bad)) throw new Error(`document still contains ${bad}`);
  }
  for (const good of ['src="blob:local"', "<p>Hello</p>", "Hi &lt;b&gt;there&lt;/b&gt;", "Ada &lt;ada@example.com&gt;", "2 remote images were not loaded"]) {
    if (!html.includes(good)) throw new Error(`document is missing ${good}`);
  }
});

// ---------- .eml (MIME) emails ----------
test("eml: encoded headers, parameters and address lists", () => {
  eq(decodeHeader("=?utf-8?b?Q2Fmw6k=?= =?utf-8?q?_=E2=98=95?= and more"), "Café ☕ and more"); // the space between encoded words is dropped
  eq(decodeHeader("=?iso-8859-1?q?Andr=E9?="), "André");
  eq(decodeHeader("plain UTF-8 bytes: \xc3\xa9"), "plain UTF-8 bytes: é"); // raw 8-bit headers, one char per byte
  eq(parseParams(`attachment; filename*0*=utf-8''R%C3%A9sum; filename*1*=%C3%A9.pdf; size=3`),
    { value: "attachment", params: { size: "3", filename: "Résumé.pdf" } });
  eq(parseParams(`text/html; charset="utf-8"; name="a; b.html"`).params, { charset: "utf-8", name: "a; b.html" });
  eq(parseAddresses(`"Smith, Bob" <bob@x.org>, =?utf-8?q?Zo=C3=AB=2C?= Smith <zoe@x.org>, carol@x.org, undisclosed-recipients:;`),
    [{ name: "Smith, Bob", email: "bob@x.org" }, { name: "Zoë, Smith", email: "zoe@x.org" }, { name: "", email: "carol@x.org" }]);
});
test("eml: reads a multipart email written by Python's email library", () => {
  const e = readEml(emlBuffer("newsletter.eml"));
  eq([e.subject, e.from, e.date.toISOString(), e.encoding], ["Café ☕ menu, 日本語 and more", { name: "Zoë, Smith", email: "zoe@example.com" }, "2026-12-07T09:30:00.000Z", "utf-8"]);
  eq([e.to, e.cc], [[{ name: "Ada Lovelace", email: "ada@example.com" }, { name: "", email: "bob@example.org" }], [{ name: "", email: "carol@example.net" }]]);
  if (!e.text.includes("crème brûlée for 5 €")) throw new Error(`text body: ${e.text}`);
  if (!e.html.includes('<img id="logo" src="cid:logo@offgrid"') || !e.html.includes("crème brûlée for 5 €")) throw new Error("HTML body");
  // the inline logo is shown in the email, so it isn't listed again; the PDF and the attached email are
  eq(e.attachments.map((a) => [a.name, a.hidden, a.embedded, a.contentId ?? null]),
    [["logo.png", true, false, "logo@offgrid"], ["Résumé 2026.pdf", false, false, ""], ["Original booking (attached email)", false, true, null]]);
  eq([Array.from(e.attachments[0].bytes().slice(1, 4)), e.attachments[1].size], [[...new TextEncoder().encode("PNG")], 18]);
  eq(new TextDecoder().decode(e.attachments[1].bytes()), "%PDF-1.4\n% sample\n");
});
test("eml: legacy Japanese (ISO-2022-JP), quoted-printable and damaged files", () => {
  const jp = readEml(emlBuffer("japanese.eml"));
  eq([jp.subject, jp.from.name, jp.encoding, jp.html], ["会議のお知らせ", "山田 太郎", "iso-2022-jp", null]);
  if (!jp.text.includes("会議は午後3時です")) throw new Error(`text: ${jp.text}`);

  // LF line endings, a folded header, windows-1252 quoted-printable, a filename split
  // over two parameters, and no closing boundary (as in a file cut short)
  const raw = [
    "From: shop@example.com", "Subject: Your", "  order", "Content-Type: multipart/mixed;", ' boundary="b1"', "",
    "preamble", "--b1", "Content-Type: text/html; charset=windows-1252", "Content-Transfer-Encoding: quoted-printable", "",
    "<p>Caf=E9 =80 =", "soft break</p>", "--b1", "Content-Type: text/csv",
    "Content-Disposition: attachment; filename*0=\"order-\"; filename*1=\"42.csv\"", "", "a,b", "",
  ].join("\n");
  const e = readEml(new TextEncoder().encode(raw).buffer);
  eq([e.subject, e.html.trim(), e.text, e.date], ["Your order", "<p>Café € soft break</p>", "", null]);
  eq(e.attachments.map((a) => [a.name, a.mime, new TextDecoder().decode(a.bytes())]), [["order-42.csv", "text/csv", "a,b\n"]]);

  throws(() => readEml(new TextEncoder().encode("just some text\nwith no headers").buffer), /\.eml/);
  eq([isOutlookMsg(msgBuffer("test1.msg")), isOutlookMsg(emlBuffer("newsletter.eml")), isOutlookMsg(new ArrayBuffer(0))], [true, false, false]);
});

// ---------- PDF page ranges ----------
test("pages: ranges, open ends and errors", () => {
  eq(parsePageRanges("1-3, 5, 8-", 10), [[0, 1, 2], [4], [7, 8, 9]]);
  eq(parsePageRanges("-2", 5), [[0, 1]]);
  throws(() => parsePageRanges("4-12", 10), /outside the document's 10 pages/);
  throws(() => parsePageRanges("5-2", 10), /backwards/);
  throws(() => parsePageRanges("a", 10), /isn't a page/);
  throws(() => parsePageRanges(" ", 10), /Enter pages/);
});

// ---------- timestamps ----------
test("time: detects the unit", () => {
  eq(parseTimestamp("1700000000").unit, "seconds");
  eq(parseTimestamp("1700000000000").date.toISOString(), "2023-11-14T22:13:20.000Z");
  eq(parseTimestamp("1700000000000000").unit, "microseconds");
  eq(parseTimestamp("2026-12-07T14:30:00Z").date.toISOString(), "2026-12-07T14:30:00.000Z");
  throws(() => parseTimestamp("yesterday-ish"), /Couldn't read/);
});
test("time: time zones", () => {
  const d = new Date("2026-12-07T14:30:00Z");
  eq(inZone(d, "UTC"), "2026-12-07 14:30:00 UTC");
  eq(inZone(d, "Asia/Kolkata"), "2026-12-07 20:00:00 UTC+5:30");
  eq(inZone(d, "America/Chicago"), "2026-12-07 08:30:00 UTC-6");
  eq(inZone(new Date("2026-07-07T14:30:00Z"), "America/Chicago"), "2026-07-07 09:30:00 UTC-5"); // daylight time
});

// ---------- SLO burn rate ----------
const near = (a, b, what = "", tolerance = 1e-9) => { if (Math.abs(a - b) > tolerance) throw new Error(`${what} expected ${b}, got ${a}`); };
test("burn rate: rates, thresholds and Prometheus rules", () => {
  near(burnRate(99.9, 1), 10);
  eq([parseErrorRate("25/10000"), parseErrorRate("0.5%"), parseErrorRate("2")], [0.25, 0.5, 2]);
  throws(() => parseErrorRate("lots"), /percentage/);
  throws(() => parseErrorRate("5/0"), /can't be 0/);
  const t = alertThresholds(99.9, 30 * 86400);
  t.forEach((p, i) => { near(p.burn, [14.4, 6, 1][i], "burn"); near(p.errorRatePercent, [1.44, 0.6, 0.1][i], "error rate"); });
  const rules = prometheusRules(99.9, 30 * 86400, 'errors{code=~"5.."}', "requests", "api");
  for (const s of ["> (14.4 * 0.001)", "[1h]", "[5m]", "[3d]", "severity: ticket", "alert: api_error_budget_burn_page_1"]) {
    if (!rules.includes(s)) throw new Error(`rules lack ${s}`);
  }
});

// ---------- security headers ----------
const GOOD_HEADERS = `strict-transport-security: max-age=63072000; includeSubDomains; preload
content-security-policy: default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'
x-content-type-options: nosniff
referrer-policy: strict-origin-when-cross-origin
permissions-policy: camera=()
cross-origin-opener-policy: same-origin`;
const BAD_HEADERS = `HTTP/2 200
server: nginx/1.18.0
x-powered-by: Express
strict-transport-security: max-age=86400
content-security-policy: default-src 'self'; script-src 'self' 'unsafe-inline'
set-cookie: session=abc; Path=/; HttpOnly`;
test("headers: a strong set grades A+", () => {
  const r = checkHeaders(GOOD_HEADERS);
  eq([r.grade, r.score], ["A+", 100]);
  eq(r.findings.filter((f) => f.level === "bad" || f.level === "warn").length, 0);
});
test("headers: weak headers are flagged, with fixes", () => {
  const r = checkHeaders(BAD_HEADERS);
  eq(r.grade, "F");
  const find = (header) => r.findings.filter((f) => f.header.startsWith(header));
  eq(find("Content-Security-Policy")[0].level, "bad");
  if (!/unsafe-inline/.test(find("Content-Security-Policy")[0].message)) throw new Error("CSP message");
  eq(find("Clickjacking")[0].level, "bad");
  eq(find("Server")[0].level, "warn");
  eq(find("Set-Cookie: session")[0].level, "warn");
  const fixes = suggestedHeaders(r.findings);
  if (!fixes.includes("X-Content-Type-Options: nosniff") || !fixes.includes("X-Frame-Options: DENY")) throw new Error(fixes.join("|"));
});
test("headers: redirects, cookies and errors", () => {
  const p = parseHeaders("HTTP/1.1 301 Moved Permanently\nLocation: https://x/\n\nHTTP/2 200\nserver: a");
  eq([p.status, p.headers.length, p.redirects], ["HTTP/2 200", 1, 1]);
  const r = checkHeaders("set-cookie: id=1; SameSite=None; HttpOnly");
  eq(r.findings.find((f) => f.header === "Set-Cookie: id").level, "bad");
  throws(() => checkHeaders("just some text"), /No headers found/);
});

// ---------- Kubernetes ----------
const yaml = window.jsyaml;
const MANIFESTS = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 2
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: nginx:latest
          env:
            - name: DB_PASSWORD
              value: hunter2
---
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: wbe
  ports:
    - port: 80
---
apiVersion: networking.k8s.io/v1beta1
kind: Ingress
metadata:
  name: web
`;
test("k8s: finds the common problems", () => {
  const { documents, counts } = checkManifests(MANIFESTS, yaml);
  eq(documents.map((d) => `${d.kind} ${d.name} @${d.line}`), ["Deployment web @1", "Service web @22", "Ingress web @32"]);
  const text = (d) => d.findings.map((f) => `${f.level}: ${f.message}`).join("\n");
  for (const s of [":latest", "DB_PASSWORD", "No memory limit", "readinessProbe", "non-root"]) {
    if (!text(documents[0]).includes(s)) throw new Error(`Deployment findings lack ${s}`);
  }
  if (!/^warn: Selects no pods/m.test(text(documents[1]))) throw new Error(text(documents[1]));
  if (!/^error: .*removed in Kubernetes 1\.22\. Use networking\.k8s\.io\/v1/m.test(text(documents[2]))) throw new Error(text(documents[2]));
  eq(counts.error, 1);
});
test("k8s: selector mismatch, bad names, YAML errors and document lines", () => {
  const bad = checkManifests("apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: Web_App\nspec:\n  selector:\n    matchLabels: {app: a}\n  template:\n    metadata: {labels: {app: b}}\n    spec:\n      containers: [{name: c, image: 'x:1'}]\n", yaml);
  const msgs = bad.documents[0].findings.map((f) => f.message).join("\n");
  if (!msgs.includes("Doesn't match the pod template's labels") || !msgs.includes("isn't a valid name")) throw new Error(msgs);
  const broken = checkManifests("a: 1\n---\nkind: [unclosed\n", yaml);
  if (!/^YAML error on line \d+/.test(broken.documents[1].findings[0].message)) throw new Error(broken.documents[1].findings[0].message);
  eq(splitDocuments("---\na: 1\n---\n# c\n---\nb: 2\n").map((d) => d.line), [2, 6]);
});

// ---------- CSV and Markdown tables ----------
test("csv: quotes, line breaks inside quotes, delimiters and errors", () => {
  eq(parseCsv('a,b\n"x, y","he said ""hi"""\n1,\n'), [["a", "b"], ["x, y", 'he said "hi"'], ["1", ""]]);
  eq(parseCsv('a\r\n"line1\nline2"\r\n'), [["a"], ["line1\nline2"]]);
  throws(() => parseCsv('a,"b\n'), /starts on line 1/);
  eq([detectDelimiter("a;b;c\n1;2;3"), detectDelimiter("a\tb\n1\t2"), detectDelimiter("a,b\n1,2")], [";", "\t", ","]);
  eq(toCsv([["a", "b,c", 'q"'], [1, null, " x"]]), 'a,"b,c","q"""\n1,," x"\n');
});
test("csv: CSV ↔ JSON", () => {
  eq(csvToJson("name,age,ok\nAsha,30,true\nRavi,007,\n"), [{ name: "Asha", age: 30, ok: true }, { name: "Ravi", age: "007", ok: "" }]);
  eq(csvToJson("a,a,\n1,2,3"), [{ a: 1, a_2: 2, column_3: 3 }]);
  eq(jsonToCsv([{ a: 1, b: { c: 2 } }, { a: 3, d: [1, 2] }]), 'a,b.c,d\n1,2,\n3,,"[1,2]"\n');
  throws(() => jsonToCsv([1, 2]), /list of objects/);
});
test("csv: Markdown tables both ways", () => {
  const md = toMarkdownTable([["Name", "Age"], ["Asha", "30"]], ["", "right"]);
  eq(md, "| Name | Age |\n| ---- | --: |\n| Asha |  30 |\n");
  eq(parseMarkdownTable(md), { rows: [["Name", "Age"], ["Asha", "30"]], align: ["", "right"] });
  eq(toMarkdownTable([["a|b"]]), "| a\\|b |\n| ---- |\n");
  throws(() => parseMarkdownTable("just text\nmore"), /Not a Markdown table/);
});

// ---------- IDs ----------
const fixedBytes = (value) => (n) => new Uint8Array(n).fill(value);
test("ids: UUID v4, v7 and ULID layout", () => {
  eq(uuidv4(fixedBytes(0xff)), "ffffffff-ffff-4fff-bfff-ffffffffffff");
  eq(uuidv7(1700000000000, fixedBytes(0)), "018bcfe5-6800-7000-8000-000000000000");
  const id = ulid(1700000000000, fixedBytes(0));
  eq([id.length, id.endsWith("0".repeat(16)), inspectId(id).time.getTime()], [26, true, 1700000000000]);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(uuidv4())) throw new Error("bad random v4");
});
test("ids: decoding versions and times (RFC 9562 examples)", () => {
  const at = "2022-02-22T19:22:22.000Z";
  eq(inspectId("C232AB00-9414-11EC-B3C8-9F6BDECED846").time.toISOString(), at);
  eq(inspectId("1EC9414C-232A-6B00-B3C8-9F6BDECED846").time.toISOString(), at);
  const v7 = inspectId("{017F22E2-79B0-7CC3-98C4-DC0C0C07398F}");
  eq([v7.time.toISOString(), v7.version.startsWith("version 7"), v7.variant.startsWith("RFC")], [at, true, true]);
  eq(inspectId("00000000-0000-0000-0000-000000000000").version, "the nil UUID (all zeros)");
  throws(() => inspectId("not-an-id"), /isn't a UUID/);
});

// ---------- passwords ----------
test("passwords: unbiased picks, character sets and secrets", () => {
  const seq = (...values) => { let i = 0; return () => [values[i++]]; };
  eq(randomBelow(10, seq(5)), 5);
  eq(randomBelow(10, seq(4294967295, 7)), 7); // the top of the range is redrawn
  const pw = makePassword(12, { symbols: false });
  if (!/^[A-Za-z0-9]{12}$/.test(pw) || !/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw)) throw new Error(pw);
  if (/[Il1O0o|]/.test(makePassword(64, { avoidAmbiguous: true }))) throw new Error("look-alike characters");
  throws(() => makePassword(12, { lower: false, upper: false, digits: false, symbols: false }), /at least one/);
  eq(makeSecret(32, "hex", fixedBytes(0)), "00".repeat(32));
  eq(makeSecret(8, "base64url", () => new Uint8Array([251, 255, 191, 0, 0, 0, 0, 0])), "-_-_AAAAAAA");
  eq(entropyBits(10, 64), 60);
});

// ---------- text ----------
test("text: counts, SMS parts and top words", () => {
  const c = countText("Hello world. How are you?\n\nNew paragraph here.");
  eq([c.words, c.sentences, c.paragraphs, c.lines], [8, 3, 2, 3]);
  eq(countText("👍🏽 ok").characters, 4);
  eq([smsParts("hello").messages, smsParts("a".repeat(160)).messages, smsParts("a".repeat(161)).messages], [1, 1, 2]);
  eq(smsParts("नमस्ते").encoding, "Unicode (UCS-2)");
  eq(topWords("the cat and the cat sat"), [["cat", 2], ["sat", 1]]);
});
test("text: case conversion", () => {
  eq(splitWords("HTTPServer_error-codeId"), ["HTTP", "Server", "error", "code", "Id"]);
  const conv = (name, text) => convertCase(text, CASES.find((c) => c[0] === name)[1]);
  eq(conv("camelCase", "user account ID"), "userAccountId");
  eq(conv("snake_case", "userAccountID"), "user_account_id");
  eq(conv("CONSTANT_CASE", "max-retry count"), "MAX_RETRY_COUNT");
  eq(conv("kebab-case", "Hello World\nfoo bar"), "hello-world\nfoo-bar");
  eq(conv("Title Case", "the lord of the rings"), "The Lord of the Rings");
  eq(conv("Sentence case", "HELLO WORLD. i am here"), "Hello world. I am here");
});
test("text: lorem ipsum", () => {
  eq(lorem(3, "words", { random: () => 0 }), "Lorem ipsum dolor");
  const p = lorem(2, "paragraphs", { random: () => 0.5 });
  eq([p.split("\n\n").length, p.startsWith("Lorem ipsum dolor sit amet, consectetur adipiscing elit.")], [2, true]);
  throws(() => lorem(0), /1 to 1000/);
});

// ---------- number bases ----------
test("base: parsing, converting and two's complement", () => {
  eq([parseNumber("0xff", 16), parseNumber("1111_0000", 2), parseNumber("-z", 36), parseNumber("123456789012345678901234567890", 10) * 2n].map(String),
    ["255", "240", "-35", "246913578024691357802469135780"]);
  throws(() => parseNumber("12", 2), /isn't a digit in base 2/);
  eq([toBase(255n, 2), toBase(255n, 16)], ["11111111", "ff"]);
  eq([String(twosComplement(-1n, 8)), twosComplement(256n, 8), String(asSigned(255n, 8))], ["255", null, "-1"]);
  eq([group("11010110", 4), group("101", 4)], ["1101 0110", "101"]);
});

// ---------- units ----------
test("units: conversions and formatting", () => {
  near(convert(1, "mi", "km", "length"), 1.609344);
  near(convert(100, "°C", "°F", "temperature"), 212);
  near(convert(-40, "°F", "°C", "temperature"), -40);
  throws(() => convert(-300, "°C", "K", "temperature"), /absolute zero/);
  eq(formatNumber(convert(1, "GiB", "MB", "data")), "1,073.741824");
  eq([formatNumber(0.1 + 0.2), formatNumber(1e-9), formatNumber(0)], ["0.3", "1e-9", "0"]);
});

// ---------- colours ----------
test("color: parsing and formats", () => {
  eq(parseColor("#1f6feb"), { r: 31, g: 111, b: 235, a: 1 });
  eq(parseColor("#fff8").a, 0.533);
  eq(parseColor("rgb(255 0 0 / 50%)"), { r: 255, g: 0, b: 0, a: 0.5 });
  eq(parseColor("hsl(120, 100%, 25%)"), { r: 0, g: 128, b: 0, a: 1 });
  eq(parseColor("not a color"), null);
  const f = Object.fromEntries(formats({ r: 255, g: 0, b: 0, a: 1 }));
  eq([f.HEX, f.HSL, f.RGB], ["#ff0000", "hsl(0 100% 50%)", "rgb(255 0 0)"]);
  const ok = rgbToOklch({ r: 255, g: 0, b: 0 });
  near(ok.l, 62.8, "L", 0.1); near(ok.c, 0.2577, "C", 0.001); near(ok.h, 29.2, "H", 0.2);
});
test("color: WCAG contrast", () => {
  near(contrast({ r: 0, g: 0, b: 0, a: 1 }, { r: 255, g: 255, b: 255, a: 1 }), 21);
  near(contrast(parseColor("#777"), parseColor("#fff")), 4.48, "#777 on white", 0.01);
  const better = readableVariant(parseColor("#999"), parseColor("#fff"));
  if (contrast(better, parseColor("#fff")) < 4.5) throw new Error("suggestion doesn't pass");
});

// ---------- HTTP codes and ports ----------
test("reference: search status codes and ports", () => {
  const codes = findStatus("50").map((s) => s.code);
  eq([codes.includes(502), codes.includes(504), codes.includes(404)], [true, true, false]);
  eq(findStatus("rate limit").map((s) => s.code), [429]);
  eq(findPorts("6443")[0].service, "Kubernetes API server");
  eq(findPorts("redis").map((p) => p.port), [6379]);
});

// ---------- PDF stamping and image pages ----------
test("pdf stamp: numbering text and placement on normal and rotated pages", () => {
  eq(numberText("Page {n} of {total}", 3, 10), "Page 3 of 10");
  const page = { W: 600, H: 800, x0: 0, y0: 0, rotation: 0 };
  eq(placeText(page, 100, 10, "bottom-center", 28), { x: 250, y: 28, rotate: 0 });
  eq(placeText(page, 100, 10, "top-right", 28), { x: 472, y: 762, rotate: 0 });
  // a page turned 90°: the reader sees 800 wide, 600 tall
  eq(placeText({ ...page, rotation: 90 }, 100, 10, "bottom-center", 28), { x: 572, y: 350, rotate: 90 });
  eq(toPage(5, 7, { W: 600, H: 800, x0: 10, y0: 20, rotation: 0 }), { x: 15, y: 27 });
  eq(toPage(5, 7, { W: 600, H: 800, rotation: 180 }), { x: 595, y: 793 });
  const w = placeWatermark(page, 200, 50, 0);
  eq([w.x, w.rotate], [200, 0]);
});
test("images to pdf: page layout and JPEG orientation", () => {
  eq(layoutImage(300, 200, "fit", "auto", 0), { pageW: 300, pageH: 200, x: 0, y: 0, w: 300, h: 200 });
  const l = layoutImage(1000, 500, "a4", "auto", 20);
  eq([l.pageW, l.pageH, l.x], [841.89, 595.28, 20]);
  near(l.w, 801.89, "width", 1e-6);
  const small = layoutImage(200, 100, "a4", "portrait", 0); // never enlarged
  eq([small.w, small.h, small.pageW], [200, 100, 595.28]);
  const exif = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x22, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0x00, 0x2a, 0, 0, 0, 8,
    0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0]);
  eq([jpegOrientation(exif), jpegOrientation(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2])), jpegOrientation(new Uint8Array([0x89, 0x50]))], [6, 1, 1]);
});

// ---------- XML ----------
test("xml: format, minify, mixed content and errors", () => {
  const src = '<?xml version="1.0"?><a x="1"><b>hi</b><c/><!-- note --><d><e>t &amp; u</e></d></a>';
  const pretty = '<?xml version="1.0"?>\n<a x="1">\n  <b>hi</b>\n  <c/>\n  <!-- note -->\n  <d>\n    <e>t &amp; u</e>\n  </d>\n</a>\n';
  eq(formatXml(src), pretty);
  eq(formatXml(pretty, null), src);
  eq(formatXml("<p>Hello <b>you</b> there</p>"), "<p>Hello <b>you</b> there</p>\n");
  throws(() => formatXml("<a><b></a>"), /Not well-formed/);
});
test("xml: well-formedness errors give the line and column", () => {
  throws(() => formatXml("<a>\n<b></a>"), /line 2, column 4\): <\/a> doesn't match <b>/);
  throws(() => formatXml("<a>\n  <b x='1' x='2'/>\n</a>"), /line 2, column 12\): attribute x appears twice/);
  throws(() => formatXml("<a>fish & chips</a>"), /bare & must be written &amp;/);
  throws(() => formatXml("<a/><b/>"), /only one root element/);
  throws(() => formatXml("<a>"), /<a> is never closed/);
  eq(formatXml("<!DOCTYPE note><note>x</note>"), "<!DOCTYPE note>\n<note>x</note>\n");
});

// ---------- SQL ----------
test("sql: clauses, joins, conditions and functions", () => {
  eq(formatSql("select a, count(*) as n from users u left join orders o on o.user_id = u.id where u.active = true and o.total > 10 group by a order by n desc limit 10;"),
    "SELECT\n  a,\n  count(*) AS n\nFROM\n  users u\n  LEFT JOIN orders o ON o.user_id = u.id\nWHERE\n  u.active = TRUE\n  AND o.total > 10\nGROUP BY\n  a\nORDER BY\n  n DESC\nLIMIT 10;\n");
  eq(formatSql("select * from t where id in (select id from u) and x::int = 1"),
    "SELECT\n  *\nFROM\n  t\nWHERE\n  id IN (\n    SELECT\n      id\n    FROM\n      u\n  )\n  AND x::int = 1\n");
  eq(formatSql("update t set a = 'it''s', b = 2 where id = 3", { upper: false }), "update\n  t\nset\n  a = 'it''s',\n  b = 2\nwhere\n  id = 3\n");
  eq(minifySql("SELECT a -- first\n, b\nFROM t"), "SELECT a /* first */, b FROM t");
});

// ---------- TOML ----------
test("toml: tables, arrays of tables, inline tables, dates and dotted keys", () => {
  const doc = parseToml(`title = "TOML"
[owner]
name = "Tom"
dob = 1979-05-27T07:32:00-08:00
[database]
ports = [ 8000, 8001, 8002 ]
enabled = true
temp = { cpu = 79.5, case = 72.0 }
[[products]]
name = "Hammer"
sku = 738594937
[[products]]
name = "Nail" # a comment
a.b.c = 1
`);
  eq(doc, { title: "TOML", owner: { name: "Tom", dob: "1979-05-27T07:32:00-08:00" }, database: { ports: [8000, 8001, 8002], enabled: true, temp: { cpu: 79.5, case: 72 } },
    products: [{ name: "Hammer", sku: 738594937 }, { name: "Nail", a: { b: { c: 1 } } }] });
});
test("toml: strings, numbers and errors", () => {
  const doc = parseToml(String.raw`s = "a\tb\u00e9"
l = 'C:\path'
m = """
line1
line2"""
hex = 0xff
big = 9007199254740993
u = 1_000`);
  eq(doc, { s: "a\tbé", l: "C:\\path", m: "line1\nline2", hex: 255, big: "9007199254740993", u: 1000 });
  throws(() => parseToml("a = 1\na = 2"), /Line 2: "a" is set twice/);
  throws(() => parseToml("[t]\n[t]"), /defined twice/);
  throws(() => parseToml("x = hello"), /strings need quotes/);
});
test("toml: writing, and reading back", () => {
  const value = { title: "T", tags: ["a", "b"], owner: { name: "Tom", "full name": "T M" }, products: [{ name: "H" }, { name: "N" }] };
  const text = toToml(value);
  eq(text, 'title = "T"\ntags = ["a", "b"]\n\n[owner]\nname = "Tom"\n"full name" = "T M"\n\n[[products]]\nname = "H"\n\n[[products]]\nname = "N"\n');
  eq(parseToml(text), value);
  eq(toToml({ a: { b: { c: 1 } } }), "[a.b]\nc = 1\n");
  throws(() => toToml({ n: null }), /no null/);
  throws(() => toToml([1]), /object/);
});

// ---------- JSONPath (examples from RFC 9535) ----------
const STORE = { store: {
  book: [
    { category: "reference", author: "Nigel Rees", title: "Sayings of the Century", price: 8.95 },
    { category: "fiction", author: "Evelyn Waugh", title: "Sword of Honour", price: 12.99 },
    { category: "fiction", author: "Herman Melville", title: "Moby Dick", isbn: "0-553-21311-3", price: 8.99 },
    { category: "fiction", author: "J. R. R. Tolkien", title: "The Lord of the Rings", isbn: "0-395-19395-8", price: 22.99 },
  ],
  bicycle: { color: "red", price: 399 },
} };
const jp = (path, data = STORE) => jsonPath(data, path).map((m) => m.value);
test("jsonpath: names, wildcards, descendants, indexes and slices", () => {
  eq(jp("$.store.book[*].author").length, 4);
  eq(jp("$..author").length, 4);
  eq(jp("$.store.*").length, 2);
  eq(jp("$.store..price"), [8.95, 12.99, 8.99, 22.99, 399]);
  eq(jp("$..book[2].title"), ["Moby Dick"]);
  eq(jp("$..book[-1].title"), ["The Lord of the Rings"]);
  eq(jp("$..book[0,1].title").length, 2);
  eq(jp("$.store.bicycle['color']"), ["red"]);
  eq([jp("$[1:3]", [0, 1, 2, 3]), jp("$[::-1]", [0, 1, 2, 3]), jp("$[5:]", [0, 1])], [[1, 2], [3, 2, 1, 0], []]);
  eq(jsonPath(STORE, "$.store.book[0].title")[0].path, "$['store']['book'][0]['title']");
});
test("jsonpath: filters, logic and functions", () => {
  eq(jp("$..book[?@.isbn].title"), ["Moby Dick", "The Lord of the Rings"]);
  eq(jp("$..book[?!@.isbn].title"), ["Sayings of the Century", "Sword of Honour"]);
  eq(jp("$..book[?@.price<10].title"), ["Sayings of the Century", "Moby Dick"]);
  eq(jp("$..book[?@.category == 'fiction' && @.price > 20].title"), ["The Lord of the Rings"]);
  eq(jp("$..book[?@.isbn == null]").length, 0); // missing isn't null
  eq(jp("$..book[?length(@.title) > 15].title"), ["Sayings of the Century", "The Lord of the Rings"]);
  eq(jp("$..book[?match(@.author, 'J.*')].author"), ["J. R. R. Tolkien"]);
  eq(jp("$..book[?search(@.title, 'of')].title").length, 3);
  throws(() => parsePath("store.book"), /starts with \$/);
  throws(() => parsePath("$.store["), /expected/);
});

// ---------- JSON Schema ----------
test("json schema: types, ranges, formats, enums and extra properties", () => {
  const schema = { type: "object", required: ["id", "email", "roles"], additionalProperties: false, properties: {
    id: { type: "integer", minimum: 1 }, email: { type: "string", format: "email" },
    roles: { type: "array", items: { enum: ["admin", "editor", "viewer"] }, minItems: 1, uniqueItems: true } } };
  const r = validate(schema, { id: 0, email: "asha@example", roles: ["admin", "owner"], nickname: "A" });
  eq(r.errors.map((e) => `${e.path} ${e.keyword}`), ["/id minimum", "/email format", "/roles/1 enum", "/nickname additionalProperties"]);
  eq(validate(schema, { id: 1, email: "a@b.co", roles: ["admin"] }).valid, true);
  eq(validate(schema, { id: 1, email: "a@b.co" }).errors[0].message, 'is missing the required property "roles"');
});
test("json schema: $ref, oneOf, if/then, tuples and unsupported references", () => {
  const ref = { $defs: { pos: { type: "number", minimum: 0 } }, type: "array", items: { $ref: "#/$defs/pos" } };
  eq(validate(ref, [1, -1]).errors.map((e) => e.path), ["/1"]);
  eq(validate({ oneOf: [{ type: "integer" }, { type: "number" }] }, 1).errors[0].keyword, "oneOf");
  eq(validate({ oneOf: [{ type: "integer" }, { type: "number" }] }, 1.5).valid, true);
  eq(validate({ if: { properties: { country: { const: "IN" } } }, then: { required: ["pin"] } }, { country: "IN" }).errors[0].keyword, "required");
  eq(validate({ items: [{ type: "string" }], additionalItems: false }, ["a", 1]).errors.map((e) => e.path), ["/1"]);
  eq(validate(false, 1).valid, false);
  eq(validate({ $ref: "https://example.com/s.json" }, 1).unsupported.length, 1);
});

// ---------- Markdown ----------
const md = (text) => toHtml(parseMarkdown(text));
test("markdown: blocks", () => {
  eq(md("# Hi *there*"), "<h1>Hi <em>there</em></h1>\n");
  eq(md("Title\n==="), "<h1>Title</h1>\n");
  eq(md("> hi"), "<blockquote><p>hi</p></blockquote>\n");
  eq(md("- a\n- b"), "<ul><li>a</li><li>b</li></ul>\n");
  eq(md("- a\n  - b"), "<ul><li>a<ul><li>b</li></ul></li></ul>\n");
  eq(md("3. a\n4. b"), '<ol start="3"><li>a</li><li>b</li></ol>\n');
  eq(md("- [x] done"), '<ul><li class="task"><input type="checkbox" disabled checked>done</li></ul>\n');
  eq(md("| a | b |\n|:--|--:|\n| 1 | 2 |"), '<table><thead><tr><th align="left">a</th><th align="right">b</th></tr></thead><tbody><tr><td align="left">1</td><td align="right">2</td></tr></tbody></table>\n');
  eq(md("```js\nlet a = 1 < 2;\n```"), '<pre><code class="language-js">let a = 1 &lt; 2;</code></pre>\n');
});
test("markdown: inline formatting and links", () => {
  eq(md("A **b** `c` [d](https://e.com)"), '<p>A <strong>b</strong> <code>c</code> <a href="https://e.com" rel="noopener noreferrer">d</a></p>\n');
  eq(md("see https://a.com."), '<p>see <a href="https://a.com" rel="noopener noreferrer">https://a.com</a>.</p>\n');
  eq(md("snake_case_name ~~x~~"), "<p>snake_case_name <del>x</del></p>\n");
  eq(md("a  \nb"), "<p>a<br>b</p>\n");
});
test("markdown: nothing unsafe gets through", () => {
  eq(md("[x](javascript:alert(1))"), "<p>x</p>\n");
  eq(md("<script>alert(1)</script>"), '<pre class="md-html">&lt;script&gt;alert(1)&lt;/script&gt;</pre>\n');
  eq(md("a <b>c</b>"), "<p>a &lt;b&gt;c&lt;/b&gt;</p>\n");
  eq(md("![cat](https://x/cat.png)"), '<p><span class="md-image" title="Not loaded: https://x/cat.png">🖼 cat</span></p>\n');
});
// ---------- ZIP and QR contents ----------
test("zip: CRC-32 and a readable archive layout", () => {
  eq(crc32(new TextEncoder().encode("hello")).toString(16), "3610a686");
  const zip = makeZip([{ name: "a.txt", bytes: new TextEncoder().encode("hello") }, { name: "पाठ.txt", bytes: new Uint8Array([1, 2]) }], new Date(2026, 11, 8, 10, 30));
  const v = new DataView(zip.buffer);
  eq([v.getUint32(0, true), v.getUint16(8, true), v.getUint32(18, true)], [0x04034b50, 0, 5]); // stored, 5 bytes
  const end = zip.length - 22;
  eq([v.getUint32(end, true), v.getUint16(end + 10, true)], [0x06054b50, 2]); // two entries
  const cd = v.getUint32(end + 16, true);
  eq([v.getUint32(cd, true), v.getUint16(cd + 8, true) & 0x0800], [0x02014b50, 0x0800]); // central directory, UTF-8 names
});
test("qr contents: links, Wi-Fi, contacts and 2FA secrets", () => {
  const link = describeQr("https://bank.example.com.evil.io/login");
  eq([link.kind, link.rows[0][1], !!link.warning, link.link], ["Link", "bank.example.com.evil.io", true, "https://bank.example.com.evil.io/login"]);
  eq(describeQr("WIFI:T:WPA;S:My\\;Net;P:pa55;H:true;;").rows, [["Network name", "My;Net"], ["Password", "pa55"], ["Security", "WPA/WPA2/WPA3"], ["Hidden network", "Yes"]]);
  eq(describeQr("BEGIN:VCARD\nVERSION:3.0\nFN:Asha Rao\nTEL;TYPE=CELL:+91 98765 43210\nEMAIL:asha@example.com\nEND:VCARD").rows,
    [["Name", "Asha Rao"], ["Phone", "+91 98765 43210"], ["Email", "asha@example.com"]]);
  eq(describeQr("mailto:a@b.co?subject=Hi").rows, [["To", "a@b.co"], ["Subject", "Hi"]]);
  eq(describeQr("otpauth://totp/Site:asha?secret=JBSWY3DPEHPK3PXP").kind, "Two-factor login secret");
  eq([describeQr("javascript:alert(1)").kind, describeQr("javascript:alert(1)").link], ["Text", undefined]);
});
test("detect: XML, SQL and TOML", () => {
  const first = (text) => detect(text)[0]?.slug;
  eq([first('<?xml version="1.0"?><a/>'), first("<note><to>A</to></note>"), first("SELECT id FROM users"), first('[package]\nname = "x"')], ["xml", "xml", "sql", "toml"]);
});
