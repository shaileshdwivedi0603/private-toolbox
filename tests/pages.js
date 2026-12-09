// Page tests: each page is loaded in an iframe and used the way a person would,
// then checked for the right result, no blocked requests and no errors.
import { TOOLS } from "../assets/js/registry.js";
import { MSG_FIXTURES } from "./fixtures/msg.js";
import { EML_FIXTURES } from "./fixtures/eml.js";

export const tests = [];
const test = (name, fn) => tests.push({ name, fn });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(check, what, timeout = 8000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { if (check()) return; } catch (e) { /* not ready yet */ }
    await sleep(50);
  }
  throw new Error(`timed out waiting for ${what}`);
}

function open(path) {
  return new Promise((resolve, reject) => {
    const frame = document.createElement("iframe");
    frame.width = 1280; frame.height = 900;
    frame.allow = "camera"; // only the QR reader asks for it (with a fake camera in tests)
    frame.addEventListener("load", async () => {
      const win = frame.contentWindow, doc = frame.contentDocument;
      // record downloads instead of saving them
      win.__downloads = [];
      const create = win.URL.createObjectURL.bind(win.URL);
      win.URL.createObjectURL = (blob) => { const url = create(blob); win.__blobs = { ...win.__blobs, [url]: blob }; return url; };
      win.HTMLAnchorElement.prototype.click = function () {
        if (this.download) win.__downloads.push({ name: this.download, blob: win.__blobs[this.href] });
      };
      try {
        await waitFor(() => doc.querySelector(".site-header"), `the shell on ${path}`);
        resolve({ frame, win, doc, $: (s) => doc.querySelector(s) });
      } catch (e) { reject(e); }
    });
    frame.src = path;
    document.getElementById("frames").append(frame);
  });
}

function close(page) {
  const problems = [...page.win.__cspViolations.map((v) => `CSP blocked: ${v}`), ...page.win.__errors];
  page.frame.remove();
  if (problems.length) throw new Error(problems.join("; "));
}

function type(page, selector, value) {
  const node = page.$(selector);
  node.value = value;
  node.dispatchEvent(new page.win.Event("input", { bubbles: true }));
}

function drop(page, selector, files) {
  const dt = new page.win.DataTransfer();
  files.forEach((f) => dt.items.add(f));
  page.$(selector).dispatchEvent(new page.win.DragEvent("drop", { dataTransfer: dt, bubbles: true }));
}

const text = (page, selector) => page.$(selector).textContent;

// The header's live counter must still read "0 sent · 0 blocked" after real use
async function expectNoNetwork(page) {
  await sleep(100); // let the PerformanceObserver deliver any pending entries
  const meter = text(page, ".privacy-badge");
  if (!meter.includes("0 sent · 0 blocked")) throw new Error(`network counter shows "${meter}"`);
}

// ---------- every page loads cleanly ----------
for (const path of ["../", "../privacy/", "../feedback/", "../help/", ...TOOLS.map((t) => `../tools/${t.slug}/`)]) {
  test(`page loads cleanly: ${path.replace("../", "/")}`, async () => {
    const page = await open(path);
    await sleep(150);
    if (!page.doc.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content.includes("connect-src 'none'")) {
      throw new Error("missing the connect-src 'none' policy");
    }
    if (!page.$("h1")) throw new Error("no heading");
    if (path.includes("/tools/") && (!page.$("#how-to-use .help-steps li") || !page.$(".crumbs .help-jump"))) throw new Error("no How to use section");
    close(page);
  });
}

// ---------- tools in use ----------
test("home: catalogue, tool count, popular row, search and category chips", async () => {
  localStorage.removeItem("recentTools");
  const p = await open("../");
  const catalog = () => p.doc.querySelectorAll("#catalog .card").length;
  if (catalog() !== TOOLS.length) throw new Error("not every tool is listed");
  if (text(p, "#tool-count") !== String(TOOLS.length)) throw new Error("wrong tool count");
  if (p.$("#popular").hidden || p.doc.querySelectorAll("#popular-cards .card").length !== 6) throw new Error("popular row");
  if (!p.$("#recent").hidden) throw new Error("recent should be hidden with no history");

  type(p, "#search", "cron");
  if (catalog() !== 1 || !p.$("#popular").hidden) throw new Error("search for cron should show 1 tool and hide popular");
  type(p, "#search", "zzz");
  if (!text(p, "#catalog").includes("No tool matches")) throw new Error("no empty-state message");
  type(p, "#search", "");

  p.$('#chips [data-category="files"]').click();
  const files = TOOLS.filter((t) => t.category === "files").length;
  if (catalog() !== files || !p.$("#popular").hidden) throw new Error(`PDF & images chip should show ${files} tools`);
  type(p, "#search", "pdf");
  const pdfFiles = TOOLS.filter((t) => t.category === "files" && `${t.name} ${t.description} ${t.keywords}`.toLowerCase().includes("pdf")).length;
  if (catalog() !== pdfFiles || pdfFiles >= files) throw new Error("chip and search should combine");
  close(p);
});

test("home: recently used tools, remembered locally and clearable", async () => {
  localStorage.removeItem("recentTools");
  close(await open("../tools/qr/"));
  close(await open("../tools/cron/"));
  const p = await open("../");
  const names = [...p.doc.querySelectorAll("#recent-cards strong")].map((s) => s.textContent);
  if (p.$("#recent").hidden || names.join("|") !== "Cron Generator & Explainer|QR Code Generator") {
    throw new Error(`recent shows ${JSON.stringify(names)}`);
  }
  p.$("#clear-recent").click();
  if (!p.$("#recent").hidden || localStorage.getItem("recentTools")) throw new Error("clear didn't work");
  close(p);
});

test("json: format with sorted keys, convert to YAML, report errors", async () => {
  const p = await open("../tools/json/");
  type(p, "#input", '{"b":1,"a":[1,2]}');
  p.$("#sort").checked = true;
  p.$("#format").click();
  if (p.$("#output").value !== '{\n  "a": [\n    1,\n    2\n  ],\n  "b": 1\n}') throw new Error(`format gave ${p.$("#output").value}`);
  p.$("#to-yaml").click();
  if (p.$("#output").value !== "a:\n  - 1\n  - 2\nb: 1\n") throw new Error(`yaml gave ${JSON.stringify(p.$("#output").value)}`);
  type(p, "#input", '{\n  "a": 1,\n}');
  p.$("#format").click();
  if (!/Invalid JSON.*line 3/.test(text(p, "#status"))) throw new Error(`error was: ${text(p, "#status")}`);
  await expectNoNetwork(p);
  close(p);
});

test("cron: describes the expression and lists 10 runs", async () => {
  const p = await open("../tools/cron/");
  type(p, "#expr", "0 9 * * 1-5");
  if (text(p, "#description") !== "At 09:00, on Monday through Friday.") throw new Error(text(p, "#description"));
  if (p.doc.querySelectorAll("#runs tbody tr").length !== 10) throw new Error("expected 10 runs");
  if (p.doc.querySelectorAll("#builder input")[4].value !== "1-5") throw new Error("builder not synced");
  type(p, "#expr", "61 * * * *");
  if (!text(p, "#status").includes("out of range")) throw new Error("no error for minute 61");
  close(p);
});

test("cidr: calculates a block and checks membership", async () => {
  const p = await open("../tools/cidr/");
  type(p, "#input", "192.168.1.77/24");
  if (!text(p, "#result").includes("192.168.1.0/24") || !text(p, "#result").includes("254")) throw new Error(text(p, "#result"));
  type(p, "#check-ip", "192.168.2.1");
  if (!text(p, "#check-status").includes("outside")) throw new Error(text(p, "#check-status"));
  close(p);
});

test("slo: downtime table and error budget", async () => {
  const p = await open("../tools/slo/");
  if (!text(p, "#downtime").includes("43m 12s")) throw new Error(text(p, "#downtime"));
  type(p, "#used", "50m");
  if (!text(p, "#budget-status").includes("exhausted")) throw new Error(text(p, "#budget-status"));
  close(p);
});

test("timestamp: converts seconds to every format", async () => {
  const p = await open("../tools/timestamp/");
  type(p, "#input", "1700000000");
  if (!text(p, "#formats").includes("2023-11-14T22:13:20.000Z")) throw new Error(text(p, "#formats"));
  if (!text(p, "#zone-table").includes("Asia/Kolkata")) throw new Error("zone table missing");
  close(p);
});

test("jwt: decodes a token", async () => {
  const p = await open("../tools/jwt/");
  type(p, "#token", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMiLCJuYW1lIjoiQWRhIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjE3MDAwMDM2MDB9.sig");
  if (!text(p, "#status").includes("expired")) throw new Error(text(p, "#status"));
  if (!text(p, "#result").includes('"name": "Ada"')) throw new Error("payload missing");
  close(p);
});

test("encode: Base64 and URL round trip", async () => {
  const p = await open("../tools/encode/");
  type(p, "#input", "héllo 👋");
  p.$("#encode").click();
  if (p.$("#output").value !== "aMOpbGxvIPCfkYs=") throw new Error(p.$("#output").value);
  p.$("#swap").click();
  p.$("#decode").click();
  if (p.$("#output").value !== "héllo 👋") throw new Error(p.$("#output").value);
  p.$('[data-mode="url"]').click();
  type(p, "#input", "a b&c");
  p.$("#encode").click();
  if (p.$("#output").value !== "a%20b%26c") throw new Error(p.$("#output").value);
  close(p);
});

test("hash: SHA-256 of text, and checksum verification", async () => {
  const p = await open("../tools/hash/");
  type(p, "#text", "abc");
  const sha256 = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
  await waitFor(() => text(p, "#hashes").includes(sha256), "the SHA-256 hash");
  type(p, "#expected", sha256.toUpperCase());
  if (!text(p, "#verify").includes("Matches the SHA-256")) throw new Error(text(p, "#verify"));
  await expectNoNetwork(p);
  close(p);
});

test("regex: highlights matches and stops a runaway pattern", async () => {
  const p = await open("../tools/regex/");
  type(p, "#text", "a1b22c333");
  type(p, "#pattern", "(\\d)(\\d*)");
  await waitFor(() => p.doc.querySelectorAll("#highlight mark").length === 3, "3 highlighted matches");
  if (p.doc.querySelectorAll("#groups tbody tr").length !== 3) throw new Error("groups table");
  type(p, "#text", "a".repeat(40) + "!");
  type(p, "#pattern", "^(a+)+$");
  await waitFor(() => text(p, "#status").includes("too slow"), "the timeout message", 6000);
  close(p);
});

test("diff: counts added and removed lines", async () => {
  const p = await open("../tools/diff/");
  p.$("#left").value = "one\ntwo\nthree";
  p.$("#right").value = "one\n2\nthree\nfour";
  p.$("#compare").click();
  if (!text(p, "#status").startsWith("2 lines added, 1 removed")) throw new Error(text(p, "#status"));
  if (p.doc.querySelectorAll("#result .add").length !== 2) throw new Error("added lines not marked");
  close(p);
});

test("qr: draws a code and saves PNG and SVG", async () => {
  const p = await open("../tools/qr/");
  type(p, "#text", "https://example.com/héllo");
  await waitFor(() => p.$("#canvas").width > 100, "the QR code");
  p.$("#svg").click();
  p.$("#png").click();
  await waitFor(() => p.win.__downloads.length === 2, "two downloads");
  const svg = await p.win.__downloads.find((d) => d.name === "qr-code.svg").blob.text();
  if (!svg.startsWith("<svg")) throw new Error("bad SVG");
  await expectNoNetwork(p);
  close(p);
});

// A PDF with `pages` pages, made with the page's own copy of pdf-lib.
// (addPage() with no size: an array from this window would fail pdf-lib's
// instanceof Array check inside the iframe's separate JavaScript realm.)
async function makePdf(win, pages, name) {
  const doc = await win.PDFLib.PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage();
  return new win.File([await doc.save()], name, { type: "application/pdf" });
}
const pageCount = async (win, blob) => (await win.PDFLib.PDFDocument.load(await blob.arrayBuffer())).getPageCount();

test("pdf: merge two files, then extract and split pages", async () => {
  const p = await open("../tools/pdf/");
  drop(p, "#merge-drop", [await makePdf(p.win, 2, "a.pdf"), await makePdf(p.win, 3, "b.pdf")]);
  if (p.doc.querySelectorAll("#merge-list li").length !== 2) throw new Error("files not listed");
  p.$("#merge").click();
  await waitFor(() => p.win.__downloads.length === 1, "the merged PDF");
  const merged = p.win.__downloads[0].blob;
  if (await pageCount(p.win, merged) !== 5) throw new Error("merged PDF should have 5 pages");

  drop(p, "#split-drop", [new p.win.File([merged], "merged.pdf", { type: "application/pdf" })]);
  await waitFor(() => text(p, "#split-info").includes("5 pages"), "the page count");
  type(p, "#ranges", "1-2, 5");
  p.$("#extract").click();
  await waitFor(() => p.win.__downloads.length === 2, "the extracted PDF");
  if (await pageCount(p.win, p.win.__downloads[1].blob) !== 3) throw new Error("extract should give 3 pages");
  p.$("#split").click();
  await waitFor(() => p.win.__downloads.length === 4, "two split files");
  const counts = [await pageCount(p.win, p.win.__downloads[2].blob), await pageCount(p.win, p.win.__downloads[3].blob)];
  if (JSON.stringify(counts) !== "[2,1]") throw new Error(`split gave ${counts}`);
  if (p.win.__downloads[3].name !== "merged-p5.pdf") throw new Error(p.win.__downloads[3].name);
  await expectNoNetwork(p);
  close(p);
});

test("image: converts and resizes a PNG to JPEG", async () => {
  const p = await open("../tools/image/");
  const canvas = p.doc.createElement("canvas");
  canvas.width = 800; canvas.height = 400;
  const ctx = canvas.getContext("2d");
  for (let i = 0; i < 400; i++) { ctx.fillStyle = `hsl(${i}, 70%, 50%)`; ctx.fillRect(i * 2, 0, 2, 400); }
  const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
  p.$("#max").value = "200";
  drop(p, "#drop", [new p.win.File([blob], "photo.png", { type: "image/png" })]);
  await waitFor(() => text(p, "#status").includes("→ 200×100"), "the conversion")
    .catch((e) => { throw new Error(`${e.message}; status was "${text(p, "#status")}"`); });
  p.$("#save").click();
  await waitFor(() => p.win.__downloads.length === 1, "the download");
  if (p.win.__downloads[0].name !== "photo.jpg" || p.win.__downloads[0].blob.type !== "image/jpeg") throw new Error("wrong output");
  await expectNoNetwork(p);
  close(p);
});

test("navigation: every non-home page links back to the catalogue, and the app Back button exists", async () => {
  for (const path of ["../privacy/", ...TOOLS.map((t) => `../tools/${t.slug}/`)]) {
    const p = await open(path);
    const crumb = p.$(".crumbs a");
    if (!crumb || crumb.textContent !== "← All tools") throw new Error(`no "← All tools" link on ${path}`);
    if (!p.$(".app-back")) throw new Error(`no app Back button on ${path}`);
    // hidden in a normal browser tab, which has its own Back button
    if (p.win.getComputedStyle(p.$(".app-back")).display !== "none") throw new Error("Back button should be hidden in a tab");
    close(p);
  }
  const p = await open("../tools/cron/");
  // a real click event: open() replaces <a>.click() to capture downloads
  p.$(".crumbs a").dispatchEvent(new p.win.MouseEvent("click", { bubbles: true, cancelable: true }));
  await waitFor(() => p.frame.contentWindow.location.pathname === "/" &&
    p.frame.contentDocument.querySelectorAll("#catalog .card").length === TOOLS.length, "the home page");
  p.frame.remove();
});

test("install: the button shows instructions, or opens the browser's own install prompt", async () => {
  const p = await open("../tools/json/");
  const button = p.$(".install-button");
  if (!button || button.hidden) throw new Error("no visible Install app button");
  // no install prompt offered (as in this test browser): instructions appear
  button.click();
  if (p.$(".install-help").hidden || !text(p, ".install-help").includes("Add to Home Screen")) throw new Error("no instructions");
  button.click();
  if (!p.$(".install-help").hidden) throw new Error("instructions should toggle closed");
  // the browser offers its prompt: the button opens it, and hides after installing
  let prompted = false;
  const offer = new p.win.Event("beforeinstallprompt", { cancelable: true });
  offer.prompt = () => { prompted = true; };
  offer.userChoice = Promise.resolve({ outcome: "accepted" });
  p.win.dispatchEvent(offer);
  if (!offer.defaultPrevented) throw new Error("the prompt should be kept for the button");
  button.click();
  await waitFor(() => prompted && button.hidden, "the install prompt");
  close(p);
});

test("msg to pdf: opens a real Outlook email with an inline image, saves attachments and prints", async () => {
  const p = await open("../tools/msg/");
  const msgFile = (name) => new p.win.File([Uint8Array.from(atob(MSG_FIXTURES[name]), (c) => c.charCodeAt(0))], name);

  drop(p, "#drop", [new p.win.File(["hello"], "notes.txt")]);
  if (!text(p, "#status").includes("isn't an email file")) throw new Error(text(p, "#status"));

  drop(p, "#drop", [msgFile("attachAndInline.msg")]);
  await waitFor(() => p.$("#preview").contentDocument?.querySelector(".email-subject")?.textContent === "Attach and inline", "the preview");
  const frameDoc = p.$("#preview").contentDocument;
  const img = frameDoc.querySelector(".WordSection1 img");
  if (!img || !img.getAttribute("src").startsWith("blob:")) throw new Error("the inline image wasn't replaced with a local copy");
  await waitFor(() => img.complete && img.naturalWidth > 0, "the inline image to display");
  if (frameDoc.querySelector("script")) throw new Error("script in preview");

  // the hidden inline image isn't offered as an attachment; the real one is, and saves
  const names = [...p.doc.querySelectorAll("#attachments .name")].map((n) => n.textContent);
  if (JSON.stringify(names) !== '["attach.png"]') throw new Error(`attachments ${names}`);
  p.$("#attachments button").click();
  await waitFor(() => p.win.__downloads.length === 1, "the attachment download");
  if (p.win.__downloads[0].name !== "attach.png" || p.win.__downloads[0].blob.size !== 1558) throw new Error("wrong attachment");

  // "Save as PDF" opens the print window for the email (recorded, not shown, here)
  let printed = false;
  p.$("#preview").contentWindow.print = () => { printed = true; };
  p.$("#save-pdf").click();
  if (!printed) throw new Error("Save as PDF didn't print the email");
  if (frameDoc.title !== "Attach and inline") throw new Error("the PDF's suggested name should be the subject");

  // Chinese, Japanese and Korean text survives in the preview
  drop(p, "#drop", [msgFile("Hello +CJK.msg")]);
  await waitFor(() => p.$("#preview").contentDocument?.body?.textContent.includes("안녕하세요"), "the CJK email");
  await expectNoNetwork(p);
  close(p);
});

test("email to pdf: opens a .eml email with an inline image, a blocked tracker and attachments", async () => {
  const p = await open("../tools/msg/");
  const emlFile = (name) => new p.win.File([Uint8Array.from(atob(EML_FIXTURES[name]), (c) => c.charCodeAt(0))], name);

  drop(p, "#drop", [emlFile("newsletter.eml")]);
  await waitFor(() => p.$("#preview").contentDocument?.querySelector(".email-subject")?.textContent === "Café ☕ menu, 日本語 and more", "the preview");
  const frameDoc = p.$("#preview").contentDocument;
  const img = frameDoc.querySelector("#logo");
  if (!img || !img.getAttribute("src").startsWith("blob:")) throw new Error("the inline image wasn't replaced with a local copy");
  await waitFor(() => img.complete && img.naturalWidth === 24, "the inline image to display");
  if (frameDoc.body.innerHTML.includes("tracker.example")) throw new Error("the tracking image is still there");
  if (!text(p, "#status").includes("1 remote image blocked")) throw new Error(text(p, "#status"));
  if (!frameDoc.querySelector(".email-meta").textContent.includes("Zoë, Smith <zoe@example.com>")) throw new Error("sender");

  const names = [...p.doc.querySelectorAll("#attachments .name")].map((n) => n.textContent);
  if (JSON.stringify(names) !== '["Résumé 2026.pdf","Original booking (attached email)"]') throw new Error(`attachments ${names}`);
  p.$("#attachments button").click();
  await waitFor(() => p.win.__downloads.length === 1, "the attachment download");
  const saved = p.win.__downloads[0];
  if (saved.name !== "Résumé 2026.pdf" || saved.blob.size !== 18 || saved.blob.type !== "application/pdf") throw new Error("wrong attachment");

  // a .msg file renamed to .eml still opens: the format is read from the content
  drop(p, "#drop", [new p.win.File([Uint8Array.from(atob(MSG_FIXTURES["test1.msg"]), (c) => c.charCodeAt(0))], "renamed.eml")]);
  await waitFor(() => p.$("#preview").contentDocument?.querySelector(".email-subject")?.textContent === "title", "the renamed Outlook email");

  drop(p, "#drop", [emlFile("japanese.eml")]);
  await waitFor(() => p.$("#preview").contentDocument?.body?.textContent.includes("会議は午後3時です"), "the Japanese email");
  await expectNoNetwork(p);
  close(p);
});

test("feedback: email and GitHub links, browser details only, nothing sent", async () => {
  const p = await open("../feedback/");
  for (const [id, subject] of [["#mail-bug", "Bug report"], ["#mail-tool", "Tool request"], ["#mail-general", "Feedback"]]) {
    const href = p.$(id).getAttribute("href");
    if (!href.startsWith("mailto:feedback.theoffgridtoolbox@gmail.com?")) throw new Error(`${id} goes to ${href}`);
    const params = new URLSearchParams(href.split("?")[1]);
    if (!params.get("subject").startsWith(subject)) throw new Error(`${id} subject is "${params.get("subject")}"`);
    if (!params.get("body").includes("don't include passwords")) throw new Error(`${id} body lacks the secrets warning`);
  }
  const issues = [...p.doc.querySelectorAll('a[href^="https://github.com/shaileshdwivedi0603/private-toolbox/issues"]')];
  if (issues.length !== 3) throw new Error("expected 3 GitHub links");
  // the copied details are only browser information
  const details = text(p, "#details");
  if (!details.startsWith("Browser: ") || details.split("\n").length !== 3) throw new Error(details);
  if (p.doc.querySelector("form")) throw new Error("the feedback page must not have a form");
  await expectNoNetwork(p);
  close(p);
  // the header menu and the footer link to it, on every kind of page
  for (const path of ["../", "../tools/json/", "../privacy/"]) {
    const page = await open(path);
    if (!page.$('.header-nav a[href$="feedback/"]')) throw new Error(`no Feedback link in the header on ${path}`);
    if (!page.$('.site-footer a[href$="feedback/"]')) throw new Error(`no Feedback link in the footer on ${path}`);
    close(page);
  }
});

// ---------- SRE tools (priority 2) ----------
test("cron: switching format converts the expression, with notes and conversions", async () => {
  const p = await open("../tools/cron/");
  type(p, "#expr", "0 9 * * 1-5");
  p.$('#dialect [data-dialect="aws"]').click();
  if (p.$("#expr").value !== "cron(0 9 ? * MON-FRI *)") throw new Error(p.$("#expr").value);
  if (p.doc.querySelectorAll("#builder input").length !== 6) throw new Error("AWS has 6 fields");
  if (!text(p, "#notes").includes("UTC")) throw new Error(text(p, "#notes"));
  if (!text(p, "#convert").includes("0 0 9 ? * MON-FRI")) throw new Error(text(p, "#convert"));
  type(p, "#expr", "cron(0 12 L * ? *)");
  if (text(p, "#description") !== "At 12:00, on the last day of the month.") throw new Error(text(p, "#description"));
  if (p.doc.querySelectorAll("#runs tbody tr").length !== 10) throw new Error("expected 10 runs");
  if (!text(p, "#convert").includes("no L, W or #")) throw new Error("the Unix conversion should explain L");
  close(p);
});

test("burn rate: status, thresholds and Prometheus rules", async () => {
  const p = await open("../tools/burn-rate/");
  // 0.5% errors against a 99.9% SLO is a burn rate of 5: a slow burn
  if (text(p, "#burn") !== "Burn rate 5×") throw new Error(text(p, "#burn"));
  if (!text(p, "#status").includes("Slow burn")) throw new Error(text(p, "#status"));
  type(p, "#rate", "200/10000");
  if (!text(p, "#status").includes("page someone now")) throw new Error(text(p, "#status"));
  if (p.doc.querySelectorAll("#thresholds tbody tr").length !== 3) throw new Error("thresholds table");
  if (!p.$("#rules").value.includes("> (14.4 * 0.001)")) throw new Error(p.$("#rules").value);
  close(p);
});

test("headers: grades pasted headers and suggests fixes", async () => {
  const p = await open("../tools/headers/");
  p.$("#example").click();
  if (text(p, "#grade") !== "F") throw new Error(`grade ${text(p, "#grade")}`);
  if (!text(p, "#findings").includes("unsafe-inline")) throw new Error("no CSP finding");
  if (!p.$("#fix-text").value.includes("X-Content-Type-Options: nosniff")) throw new Error(p.$("#fix-text").value);
  p.$('#fix-format [data-format="nginx"]').click();
  if (!p.$("#fix-text").value.includes('add_header X-Content-Type-Options "nosniff" always;')) throw new Error(p.$("#fix-text").value);
  await expectNoNetwork(p);
  close(p);
});

test("k8s: checks the example manifests", async () => {
  const p = await open("../tools/k8s/");
  p.$("#example").click();
  if (p.doc.querySelectorAll("#result .doc").length !== 3) throw new Error("expected 3 documents");
  if (!text(p, "#status").includes("1 error")) throw new Error(text(p, "#status"));
  if (!text(p, "#result").includes("Selects no pods")) throw new Error("no selector warning");
  await expectNoNetwork(p);
  close(p);
});

test("http and ports: search finds a status code", async () => {
  const p = await open("../tools/http-ports/");
  type(p, "#q", "504");
  const rows = p.doc.querySelectorAll("#codes tbody tr");
  if (rows.length !== 1 || !rows[0].textContent.includes("Gateway Timeout")) throw new Error(text(p, "#codes"));
  type(p, "#q", "redis");
  if (!text(p, "#ports").includes("6379")) throw new Error(text(p, "#ports"));
  close(p);
});

// ---------- everyday tools (Batch A) ----------
test("json ↔ csv: round trip", async () => {
  const p = await open("../tools/csv/");
  type(p, "#input", "name,age\nAsha,30\n");
  p.$("#to-json").click();
  if (JSON.stringify(JSON.parse(p.$("#output").value)) !== '[{"name":"Asha","age":30}]') throw new Error(p.$("#output").value);
  p.$("#input").value = p.$("#output").value;
  p.$("#to-csv").click();
  if (p.$("#output").value !== "name,age\nAsha,30\n") throw new Error(JSON.stringify(p.$("#output").value));
  close(p);
});

test("csv viewer: opens a file, sorts numbers and filters", async () => {
  const p = await open("../tools/csv-viewer/");
  drop(p, "#drop", [new p.win.File(["name,score\nb,10\na,9\nc,100\n"], "scores.csv", { type: "text/csv" })]);
  await waitFor(() => !p.$("#view").hidden, "the table");
  const names = () => [...p.doc.querySelectorAll("#table tbody tr")].map((r) => r.children[1].textContent).join("");
  if (names() !== "bac") throw new Error(names());
  p.doc.querySelectorAll("#table th button.sort")[1].click();
  if (names() !== "abc") throw new Error(`sorted by score: ${names()}`); // 9, 10, 100: numbers, not text
  type(p, "#filter", "c");
  await waitFor(() => names() === "c", "the filter");
  if (!text(p, "#columns").includes("Number")) throw new Error("column summary");
  await expectNoNetwork(p);
  close(p);
});

test("markdown table: spreadsheet cells to Markdown, and back to CSV", async () => {
  const p = await open("../tools/markdown-table/");
  if (!p.$("#output").value.startsWith("| Name | Role      | Joined |")) throw new Error(p.$("#output").value);
  type(p, "#input", "| a | b |\n|---|--:|\n| 1 | 2 |");
  await waitFor(() => p.$("#output").value === "a,b\n1,2\n", "the CSV");
  if (p.doc.querySelectorAll("#preview td")[1].style.textAlign !== "right") throw new Error("alignment not shown");
  close(p);
});

test("password: options change the password; secrets in each format", async () => {
  const p = await open("../tools/password/");
  if (p.$("#password").value.length !== 20 || !text(p, "#strength").includes("bits")) throw new Error(text(p, "#strength"));
  p.$("#symbols").click();
  if (!/^[A-Za-z0-9]{20}$/.test(p.$("#password").value)) throw new Error(p.$("#password").value);
  if (!/^[0-9a-f]{64}$/.test(p.$("#secret").value)) throw new Error(p.$("#secret").value);
  p.$('#format [data-format="base64url"]').click();
  if (!/^[\w-]{43}$/.test(p.$("#secret").value)) throw new Error(p.$("#secret").value);
  await expectNoNetwork(p);
  close(p);
});

test("uuid: generates each kind and decodes a v7", async () => {
  const p = await open("../tools/uuid/");
  const lines = () => p.$("#output").value.split("\n");
  if (lines().length !== 5 || !lines().every((l) => /^[0-9a-f-]{36}$/.test(l) && l[14] === "4")) throw new Error(p.$("#output").value);
  p.$('#kind [data-kind="v7"]').click();
  if (!lines().every((l) => l[14] === "7")) throw new Error(p.$("#output").value);
  p.$('#kind [data-kind="ulid"]').click();
  if (!lines().every((l) => /^[0-9A-Z]{26}$/.test(l))) throw new Error(p.$("#output").value);
  type(p, "#inspect", "017F22E2-79B0-7CC3-98C4-DC0C0C07398F");
  if (!text(p, "#inspect-result").includes("2022-02-22T19:22:22.000Z")) throw new Error(text(p, "#inspect-result"));
  close(p);
});

test("word counter: counts and limits", async () => {
  const p = await open("../tools/text-counter/");
  type(p, "#input", "Hello world. How are you?");
  await waitFor(() => p.$("#stats .stat strong")?.textContent === "5", "5 words");
  if (p.doc.querySelectorAll("#limits tbody tr").length !== 7) throw new Error("limits table");
  close(p);
});

test("case, lorem and units: convert on load and on input", async () => {
  const c = await open("../tools/case/");
  if (!text(c, "#results").includes("userAccountId") || !text(c, "#results").includes("USER_ACCOUNT_ID")) throw new Error(text(c, "#results"));
  close(c);
  const l = await open("../tools/lorem/");
  if (!l.$("#output").value.startsWith("Lorem ipsum dolor sit amet") || l.$("#output").value.split("\n\n").length !== 3) throw new Error(l.$("#output").value);
  l.$("#unit").value = "words";
  l.$("#unit").dispatchEvent(new l.win.Event("change"));
  if (l.$("#output").value !== "Lorem ipsum dolor") throw new Error(l.$("#output").value);
  close(l);
  const u = await open("../tools/units/");
  if (!text(u, "#results").includes("0.6213711922")) throw new Error(text(u, "#results")); // 1 km in miles
  u.$('#categories [data-category="temperature"]').click();
  type(u, "#value", "100");
  if (!text(u, "#results").includes("212")) throw new Error(text(u, "#results"));
  close(u);
});

test("base: every base stays in sync, with 32-bit two's complement", async () => {
  const p = await open("../tools/base/");
  if (p.$("#dec").value !== "255" || p.$("#hex").value !== "ff" || p.$("#bin").value !== "11111111") throw new Error("initial values");
  type(p, "#hex", "-1");
  if (p.$("#dec").value !== "-1") throw new Error(p.$("#dec").value);
  if (!text(p, "#bits-result").includes("4294967295")) throw new Error(text(p, "#bits-result"));
  type(p, "#bin", "102");
  if (!text(p, "#status").includes("isn't a digit in base 2")) throw new Error(text(p, "#status"));
  close(p);
});

test("color: formats, a named color, contrast and a suggestion", async () => {
  const p = await open("../tools/color/");
  if (!text(p, "#formats").includes("rgb(31 111 235)")) throw new Error(text(p, "#formats"));
  if (p.doc.querySelectorAll("#wcag tbody tr").length !== 5) throw new Error("WCAG table");
  type(p, "#fg", "teal");
  if (!text(p, "#formats").includes("#008080")) throw new Error(text(p, "#formats"));
  type(p, "#fg", "#999");
  if (!text(p, "#suggest").includes("passes AA")) throw new Error(text(p, "#suggest"));
  if (!p.$("#sample").style.color) throw new Error("sample not coloured");
  close(p);
});

// ---------- Batch B ----------
test("organize pdf: reorder, rotate and delete pages", async () => {
  const p = await open("../tools/pdf-pages/");
  drop(p, "#drop", [await makePdf(p.win, 3, "three.pdf")]);
  await waitFor(() => p.doc.querySelectorAll("#pages li").length === 3, "the page list");
  type(p, "#order", "3, 1");
  p.$("#apply-order").click();
  const names = () => [...p.doc.querySelectorAll("#pages .name")].map((n) => n.textContent.trim()).join(",");
  if (names() !== "Page 3,Page 1") throw new Error(names());
  p.doc.querySelector('#pages li button[title="Rotate right"]').click();
  if (!names().startsWith("Page 3 ↻ 90°")) throw new Error(names());
  p.$("#save").click();
  await waitFor(() => p.win.__downloads.length === 1, "the new PDF");
  const out = await p.win.PDFLib.PDFDocument.load(await p.win.__downloads[0].blob.arrayBuffer());
  if (out.getPageCount() !== 2 || out.getPage(0).getRotation().angle !== 90 || out.getPage(1).getRotation().angle !== 0) throw new Error("wrong pages or rotation");
  await expectNoNetwork(p);
  close(p);
});

test("pdf stamp: page numbers and a watermark; non-Latin text is explained", async () => {
  const p = await open("../tools/pdf-stamp/");
  const source = await makePdf(p.win, 2, "doc.pdf");
  drop(p, "#drop", [source]);
  p.$("#watermark").click();
  p.$("#apply").click();
  await waitFor(() => p.win.__downloads.length === 1, "the stamped PDF");
  const blob = p.win.__downloads[0].blob;
  if (await pageCount(p.win, blob) !== 2 || blob.size <= source.size) throw new Error("nothing was added");
  type(p, "#mark-text", "गोपनीय");
  p.$("#apply").click();
  await waitFor(() => text(p, "#status").includes("Latin letters"), "the font message");
  close(p);
});

test("images to pdf: one page per image, sized to fit", async () => {
  const p = await open("../tools/images-to-pdf/");
  const image = async (w, h, type, name) => {
    const c = p.doc.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d").fillRect(0, 0, w / 2, h / 2);
    const blob = await new Promise((r) => c.toBlob(r, type, 0.9));
    return new p.win.File([blob], name, { type });
  };
  drop(p, "#drop", [await image(200, 100, "image/png", "wide.png"), await image(100, 200, "image/jpeg", "tall.jpg")]);
  p.$("#size").value = "fit";
  p.$("#make").click();
  await waitFor(() => p.win.__downloads.length === 1, "the PDF");
  const doc = await p.win.PDFLib.PDFDocument.load(await p.win.__downloads[0].blob.arrayBuffer());
  const sizes = doc.getPages().map((pg) => `${pg.getWidth()}x${pg.getHeight()}`).join(",");
  if (sizes !== "240x140,140x240") throw new Error(sizes); // the image plus a 20 pt margin each side
  await expectNoNetwork(p);
  close(p);
});

test("xml, sql and toml: format and convert", async () => {
  const x = await open("../tools/xml/");
  type(x, "#input", "<a><b>1</b></a>");
  x.$("#format").click();
  if (x.$("#output").value !== "<a>\n  <b>1</b>\n</a>\n" || !text(x, "#status").includes("Well-formed")) throw new Error(x.$("#output").value);
  type(x, "#input", "<a><b></a>");
  x.$("#format").click();
  if (!text(x, "#status").includes("Not well-formed")) throw new Error(text(x, "#status"));
  await expectNoNetwork(x); // broken XML must not trigger the browser's styled error page (a blocked inline style)
  close(x);
  const s = await open("../tools/sql/");
  if (!s.$("#output").value.startsWith("SELECT\n  u.id,\n  u.name,\n  count(o.id) AS orders\nFROM")) throw new Error(s.$("#output").value);
  s.$("#upper").click();
  if (!s.$("#output").value.startsWith("select")) throw new Error("lower case option");
  close(s);
  const t = await open("../tools/toml/");
  t.$("#to-json").click();
  const json = JSON.parse(t.$("#output").value);
  if (json.package.name !== "offgrid" || json.dependencies.serde.features[0] !== "derive" || json.bin[0].path !== "src/main.rs") throw new Error(t.$("#output").value);
  t.$("#input").value = t.$("#output").value;
  t.$("#to-toml").click();
  if (!t.$("#output").value.includes("[[bin]]")) throw new Error(t.$("#output").value);
  close(t);
});

test("jsonpath and json schema: query and validate the examples", async () => {
  const j = await open("../tools/jsonpath/");
  if (text(j, "#status") !== "2 matches") throw new Error(text(j, "#status"));
  [...j.doc.querySelectorAll("#samples button")].find((b) => b.textContent === "All authors").click();
  if (j.doc.querySelectorAll("#results tbody tr").length !== 4) throw new Error(text(j, "#results"));
  close(j);
  const v = await open("../tools/json-schema/");
  if (!text(v, "#status").includes("4 problems") || v.doc.querySelectorAll("#errors tbody tr").length !== 4) throw new Error(text(v, "#status"));
  type(v, "#data", '{"id": 1, "email": "a@b.co", "roles": ["admin"]}');
  await waitFor(() => text(v, "#status").includes("Valid"), "a valid result");
  close(v);
});

test("markdown: renders safely, with no network requests", async () => {
  const p = await open("../tools/markdown/");
  if (!p.$("#preview h1") || !p.$("#preview table") || !p.$('#preview input[type="checkbox"]')) throw new Error("example not rendered");
  type(p, "#input", "[x](javascript:alert(1)) ![remote](https://example.com/a.png) <img src=x onerror=alert(1)>");
  await waitFor(() => text(p, "#preview").includes("remote"), "the new preview");
  if (p.$("#preview a") || p.$("#preview img")) throw new Error("unsafe link or remote image rendered");
  await expectNoNetwork(p);
  close(p);
});

// ---------- user help ----------
test("help: Try it fills the tool (one field, and two fields plus a button)", async () => {
  const c = await open("../tools/cron/");
  c.$("#how-to-use .try-it").click();
  if (c.$("#expr").value !== "*/15 9-17 * * 1-5" || !text(c, "#description").startsWith("Every 15 minutes")) throw new Error(text(c, "#description"));
  close(c);
  const d = await open("../tools/diff/");
  d.$("#how-to-use .try-it").click();
  if (!d.$("#left").value.startsWith("replicas: 2") || !d.$("#right").value.startsWith("replicas: 3") || !text(d, "#status").startsWith("2 lines added, 2 removed")) {
    throw new Error(text(d, "#status"));
  }
  close(d);
});

test("help: every Try it example fills its tool without errors", async () => {
  let tried = 0;
  for (const t of TOOLS) {
    const p = await open(`../tools/${t.slug}/`);
    for (const button of p.doc.querySelectorAll("#how-to-use .try-it")) {
      button.click();
      await sleep(400); // tools that wait for typing to pause (debounce) update after this
      const [first] = button.dataset.tryTarget.split("|");
      const expected = button.dataset.tryValue.split("\n~~~\n")[0];
      if (p.$(first).value !== expected) throw new Error(`${t.slug}: ${first} wasn't filled`);
      // (the burn-rate example is meant to show a red "page someone now" alert)
      if (t.slug !== "burn-rate" && p.$(".status.error:not(:empty)")) throw new Error(`${t.slug}: the example shows an error: ${p.$(".status.error").textContent}`);
      tried++;
    }
    close(p); // fails on any CSP violation or script error
  }
  if (tried < 25) throw new Error(`only ${tried} examples found`);
});

test("help page: guides and a link to every tool's How to use", async () => {
  const p = await open("../help/");
  const links = [...p.doc.querySelectorAll(".help-tools a")].map((a) => a.getAttribute("href"));
  if (links.length !== TOOLS.length || !links.every((h) => h.endsWith("/#how-to-use"))) throw new Error(`${links.length} tool links`);
  if (!p.$('.header-nav a[href$="help/"]')) throw new Error("no Help link in the header");
  close(p);
});

// ---------- Batch C ----------
// A PDF with one line of text on each page, made with this test page's own pdf-lib
async function textPdf(win, lines, name) {
  const doc = await PDFLib.PDFDocument.create();
  const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  for (const line of lines) doc.addPage().drawText(line, { x: 50, y: 700, size: 24, font });
  return new win.File([await doc.save()], name, { type: "application/pdf" });
}

test("pdf to images: renders pages and zips them, with no network requests", async () => {
  const p = await open("../tools/pdf-to-images/");
  drop(p, "#drop", [await textPdf(p.win, ["One", "Two"], "two.pdf")]);
  await waitFor(() => !p.$("#convert").disabled, "the PDF to load");
  p.$("#dpi").value = "96";
  p.$("#convert").click();
  await waitFor(() => p.doc.querySelectorAll("#results img").length === 2 && !p.$("#zip").hidden, "two page images", 20000);
  const img = p.$("#results img");
  await waitFor(() => img.naturalWidth > 0, "the first image to display");
  if (Math.abs(img.naturalWidth - 794) > 2) throw new Error(`page width ${img.naturalWidth}px, expected 794 (A4, 8.27 in × 96 dpi)`);
  p.$("#zip").click();
  await waitFor(() => p.win.__downloads.length === 1, "the ZIP");
  const zip = new Uint8Array(await p.win.__downloads[0].blob.arrayBuffer());
  const asText = new TextDecoder("latin1").decode(zip);
  if (zip[0] !== 0x50 || zip[1] !== 0x4b || !asText.includes("two-page-1.png") || !asText.includes("two-page-2.png")) throw new Error("bad ZIP");
  await expectNoNetwork(p);
  close(p);
});

test("pdf to text: extracts each page's text", async () => {
  const p = await open("../tools/pdf-to-text/");
  drop(p, "#drop", [await textPdf(p.win, ["Hello offgrid", "Second page"], "words.pdf")]);
  await waitFor(() => p.$("#output").value.includes("Second page"), "the text", 20000);
  if (p.$("#output").value !== "--- Page 1 ---\nHello offgrid\n\n--- Page 2 ---\nSecond page") throw new Error(JSON.stringify(p.$("#output").value));
  drop(p, "#drop", [await makePdf(window, 1, "blank.pdf")]);
  await waitFor(() => text(p, "#status").includes("No text found"), "the no-text message", 20000);
  await expectNoNetwork(p);
  close(p);
});

test("qr reader: reads a QR code from an image and explains it", async () => {
  const p = await open("../tools/qr-reader/");
  const qr = qrcode(0, "M");
  qr.addData("WIFI:T:WPA;S:Home Net;P:pa55word;;");
  qr.make();
  const bytes = Uint8Array.from(atob(qr.createDataURL(6, 24).split(",")[1]), (c) => c.charCodeAt(0));
  drop(p, "#drop", [new p.win.File([bytes], "wifi.gif", { type: "image/gif" })]);
  await waitFor(() => !p.$("#result-panel").hidden, "the result", 10000);
  const shown = text(p, "#result");
  if (!shown.includes("Wi-Fi network") || !shown.includes("Home Net") || !shown.includes("pa55word")) throw new Error(shown);
  drop(p, "#drop", [await textPdf(p.win, ["x"], "not-an-image.png")]);
  await waitFor(() => text(p, "#image-status").includes("couldn't be read"), "the error");
  await expectNoNetwork(p);
  close(p);
});

test("qr reader: the camera starts, is scanned and stops, with nothing sent", async () => {
  const p = await open("../tools/qr-reader/");
  p.$("#start").click();
  await waitFor(() => !p.$("#camera-box").hidden && p.$("#video").videoWidth > 0, "the camera picture", 10000);
  if (!text(p, "#camera-status").includes("Point the camera")) throw new Error(text(p, "#camera-status"));
  await sleep(600); // a few scans of the fake camera's test pattern (it has no QR code)
  const stream = p.$("#video").srcObject;
  p.$("#stop").click();
  if (!stream || stream.getTracks().some((t) => t.readyState !== "ended") || !p.$("#camera-box").hidden) throw new Error("the camera didn't stop");
  await expectNoNetwork(p);
  close(p);
});

test("paste anything: a pasted JWT opens in the JWT Decoder, and the hand-off is deleted", async () => {
  const p = await open("../");
  type(p, "#paste", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMiLCJuYW1lIjoiQWRhIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjE3MDAwMDM2MDB9.sig");
  await waitFor(() => p.$("#paste-result button.primary"), "a suggestion");
  if (!text(p, "#paste-result").includes("JSON Web Token")) throw new Error(text(p, "#paste-result"));
  p.$("#paste-result button.primary").click();
  // the iframe navigates to the tool; read its new document
  await waitFor(() => p.frame.contentWindow.location.pathname.endsWith("/tools/jwt/") &&
    p.frame.contentDocument.querySelector("#result")?.textContent.includes('"name": "Ada"'), "the decoded token");
  if (p.frame.contentWindow.sessionStorage.getItem("handoff") !== null) throw new Error("hand-off was not deleted");
  const win = p.frame.contentWindow;
  if (win.__cspViolations.length || win.__errors.length) throw new Error([...win.__cspViolations, ...win.__errors].join("; "));
  p.frame.remove();
});

test("offline: the service worker saves the site's pages and libraries", async () => {
  close(await open("../"));
  const reg = await navigator.serviceWorker.getRegistration("../");
  if (!reg) throw new Error("no service worker registered");
  await waitFor(() => reg.active, "the service worker to activate", 15000);
  const name = (await caches.keys()).find((k) => k.startsWith("toolbox-"));
  if (!name) throw new Error("no offline copy");
  const cache = await caches.open(name);
  for (const path of ["../", "../tools/pdf/", "../assets/vendor/pdf-lib.min.js", "../assets/js/lib/cron.js", "../manifest.webmanifest"]) {
    if (!(await cache.match(new URL(path, location.href)))) throw new Error(`offline copy is missing ${path}`);
  }
});
