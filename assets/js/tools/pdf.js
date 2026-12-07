import { $, el, setStatus, download, filePicker, formatBytes } from "../ui.js";
import { parsePageRanges } from "../lib/pages.js";

const { PDFDocument } = window.PDFLib; // loaded from assets/vendor/pdf-lib.min.js

async function load(file) {
  try {
    return await PDFDocument.load(await file.arrayBuffer());
  } catch (e) {
    if (/encrypt/i.test(e.message)) throw new Error(`${file.name} is password-protected. Remove the password first.`);
    throw new Error(`${file.name} couldn't be read as a PDF`);
  }
}

async function build(sources) { // sources: [[PDFDocument, [page indices]]]
  const out = await PDFDocument.create();
  for (const [doc, indices] of sources) {
    for (const page of await out.copyPages(doc, indices)) out.addPage(page);
  }
  return new Blob([await out.save()], { type: "application/pdf" });
}

// ---------- merge ----------
const mergeFiles = [];

function renderMergeList() {
  $("#merge-list").replaceChildren(...mergeFiles.map((file, i) => {
    const button = (label, title, action, disabled) => {
      const b = el("button", { type: "button", title, "aria-label": `${title}: ${file.name}`, disabled }, label);
      b.addEventListener("click", () => { action(); renderMergeList(); });
      return b;
    };
    return el("li", {}, el("span", { class: "name" }, `${i + 1}. ${file.name}`), el("span", { class: "hint" }, formatBytes(file.size)),
      button("↑", "Move up", () => mergeFiles.splice(i - 1, 0, ...mergeFiles.splice(i, 1)), i === 0),
      button("↓", "Move down", () => mergeFiles.splice(i + 1, 0, ...mergeFiles.splice(i, 1)), i === mergeFiles.length - 1),
      button("✕", "Remove", () => mergeFiles.splice(i, 1)));
  }));
  $("#merge").disabled = mergeFiles.length < 2;
  setStatus($("#merge-status"), mergeFiles.length === 1 ? "Add at least one more PDF to merge" : "");
}

filePicker($("#merge-drop"), $("#merge-file"), (files) => {
  mergeFiles.push(...files.filter((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name)));
  renderMergeList();
});

$("#merge").addEventListener("click", async () => {
  $("#merge").disabled = true;
  setStatus($("#merge-status"), "Merging…");
  try {
    const docs = [];
    for (const f of mergeFiles) docs.push(await load(f));
    const blob = await build(docs.map((d) => [d, d.getPageIndices()]));
    const pages = docs.reduce((n, d) => n + d.getPageCount(), 0);
    download(blob, "merged.pdf");
    setStatus($("#merge-status"), `✓ Merged ${docs.length} files, ${pages} pages, ${formatBytes(blob.size)}`, "ok");
  } catch (e) {
    setStatus($("#merge-status"), e.message, "error");
  }
  $("#merge").disabled = mergeFiles.length < 2;
});

// ---------- extract / split ----------
let splitDoc = null, splitName = "";

filePicker($("#split-drop"), $("#split-file"), async ([file]) => {
  if (!file) return;
  try {
    splitDoc = await load(file);
    splitName = file.name.replace(/\.pdf$/i, "");
    const n = splitDoc.getPageCount();
    setStatus($("#split-info"), `${file.name}: ${n} page${n === 1 ? "" : "s"}`, "ok");
    $("#ranges").value = n > 1 ? `1-${n}` : "1";
    $("#extract").disabled = $("#split").disabled = false;
  } catch (e) {
    splitDoc = null;
    setStatus($("#split-info"), e.message, "error");
    $("#extract").disabled = $("#split").disabled = true;
  }
});

$("#extract").addEventListener("click", async () => {
  try {
    const groups = parsePageRanges($("#ranges").value, splitDoc.getPageCount());
    const blob = await build([[splitDoc, groups.flat()]]);
    download(blob, `${splitName}-pages.pdf`);
    setStatus($("#split-status"), `✓ Extracted ${groups.flat().length} pages`, "ok");
  } catch (e) {
    setStatus($("#split-status"), e.message, "error");
  }
});

$("#split").addEventListener("click", async () => {
  try {
    const groups = parsePageRanges($("#ranges").value, splitDoc.getPageCount());
    for (const [i, group] of groups.entries()) {
      const label = group.length === 1 ? `p${group[0] + 1}` : `p${group[0] + 1}-${group[group.length - 1] + 1}`;
      download(await build([[splitDoc, group]]), `${splitName}-${label}.pdf`);
      if (i < groups.length - 1) await new Promise((r) => setTimeout(r, 300)); // browsers drop rapid downloads
    }
    setStatus($("#split-status"), `✓ Saved ${groups.length} files. Your browser may ask to allow multiple downloads.`, "ok");
  } catch (e) {
    setStatus($("#split-status"), e.message, "error");
  }
});
