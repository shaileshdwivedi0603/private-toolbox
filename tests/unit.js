// Unit tests for the logic modules. Runs in the browser (tests/index.html).
import { parseCron, describeCron, nextRuns, CronError } from "../assets/js/lib/cron.js";
import { parseCidr, intToIp, contains, ipToInt } from "../assets/js/lib/cidr.js";
import { diffLines, summarize } from "../assets/js/lib/diff.js";
import { allowedDowntime, errorBudget, formatDuration, parseDuration } from "../assets/js/lib/slo.js";
import { encodeBase64, decodeBase64, encodeBase64Url, encodeUrl, decodeUrl, encodeHtml, decodeHtml } from "../assets/js/lib/encode.js";
import { decodeJwt } from "../assets/js/lib/jwt.js";
import { parseTimestamp, inZone } from "../assets/js/lib/time.js";
import { parsePageRanges } from "../assets/js/lib/pages.js";
import { detect } from "../assets/js/lib/detect.js";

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
test("detect: no guess for ordinary text, invalid JSON or empty input", () => {
  eq(detect("hello there, how are you?"), []);
  eq(detect("{not json"), []);
  eq(detect("   "), []);
  eq(detect("60 * * * *").some((f) => f.slug === "cron"), false); // minute 60 is invalid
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
