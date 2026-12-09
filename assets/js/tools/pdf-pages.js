import { $, el, setStatus, download, filePicker, formatBytes } from "../ui.js";
import { parsePageRanges } from "../lib/pages.js";

const { PDFDocument, degrees } = window.PDFLib; // loaded from assets/vendor/pdf-lib.min.js

let doc = null, name = "";
let pages = []; // in the new order: { index (original, 0-based), turn (added degrees), width, height }

const sizeLabel = ({ width, height, turn, base }) => {
  const sideways = (base + turn) % 180 !== 0;
  const [w, h] = sideways ? [height, width] : [width, height];
  return `${Math.round(w)} × ${Math.round(h)} pt, ${w > h ? "landscape" : "portrait"}`;
};

function render() {
  $("#pages").replaceChildren(...pages.map((p, i) => {
    const button = (label, title, action, disabled) => {
      const b = el("button", { type: "button", title, "aria-label": `${title}: page ${p.index + 1}`, disabled }, label);
      b.addEventListener("click", () => { action(); render(); });
      return b;
    };
    return el("li", {},
      el("span", { class: "name" }, `Page ${p.index + 1}`, p.turn ? el("span", { class: "badge" }, ` ↻ ${p.turn}°`) : null),
      el("span", { class: "hint" }, sizeLabel(p)),
      button("↑", "Move up", () => pages.splice(i - 1, 0, ...pages.splice(i, 1)), i === 0),
      button("↓", "Move down", () => pages.splice(i + 1, 0, ...pages.splice(i, 1)), i === pages.length - 1),
      button("⟲", "Rotate left", () => { p.turn = (p.turn + 270) % 360; }),
      button("⟳", "Rotate right", () => { p.turn = (p.turn + 90) % 360; }),
      button("✕", "Delete", () => pages.splice(i, 1)));
  }));
  const changed = pages.length !== doc.getPageCount() || pages.some((p, i) => p.index !== i || p.turn);
  $("#save").disabled = !pages.length;
  setStatus($("#status"), !pages.length ? "Every page is deleted; reset to start again."
    : `${pages.length} of ${doc.getPageCount()} pages${changed ? ", changed" : ""}`, pages.length ? "" : "warn");
}

function reset() {
  pages = doc.getPages().map((page, index) => {
    const { width, height } = page.getSize();
    return { index, turn: 0, width, height, base: page.getRotation().angle };
  });
  render();
}

filePicker($("#drop"), $("#file"), async ([file]) => {
  if (!file) return;
  try {
    doc = await PDFDocument.load(await file.arrayBuffer());
    name = file.name.replace(/\.pdf$/i, "");
    setStatus($("#info"), `${file.name}: ${doc.getPageCount()} pages, ${formatBytes(file.size)}`, "ok");
    $("#editor").hidden = false;
    $("#order").value = "";
    reset();
  } catch (e) {
    doc = null;
    $("#editor").hidden = true;
    setStatus($("#info"), /encrypt/i.test(e.message) ? `${file.name} is password-protected. Remove the password first.` : `${file.name} couldn't be read as a PDF`, "error");
  }
});

const all = (fn) => () => { pages.forEach(fn); render(); };
$("#rotate-left").addEventListener("click", all((p) => { p.turn = (p.turn + 270) % 360; }));
$("#rotate-right").addEventListener("click", all((p) => { p.turn = (p.turn + 90) % 360; }));
$("#reverse").addEventListener("click", () => { pages.reverse(); render(); });
$("#reset").addEventListener("click", reset);
$("#apply-order").addEventListener("click", () => {
  try {
    const byIndex = Object.fromEntries(doc.getPages().map((_, i) => [i, pages.find((p) => p.index === i)]));
    const order = parsePageRanges($("#order").value, doc.getPageCount()).flat();
    const fresh = (i) => { const page = doc.getPage(i); const { width, height } = page.getSize(); return { index: i, turn: 0, width, height, base: page.getRotation().angle }; };
    pages = order.map((i) => ({ ...(byIndex[i] || fresh(i)) }));
    render();
  } catch (e) {
    setStatus($("#status"), e.message, "error");
  }
});

$("#save").addEventListener("click", async () => {
  $("#save").disabled = true;
  try {
    const out = await PDFDocument.create();
    const copied = await out.copyPages(doc, pages.map((p) => p.index));
    copied.forEach((page, k) => {
      page.setRotation(degrees((pages[k].base + pages[k].turn) % 360));
      out.addPage(page);
    });
    const blob = new Blob([await out.save()], { type: "application/pdf" });
    download(blob, `${name}-organized.pdf`);
    setStatus($("#status"), `✓ Saved ${pages.length} pages, ${formatBytes(blob.size)}`, "ok");
  } catch (e) {
    setStatus($("#status"), e.message, "error");
  }
  $("#save").disabled = !pages.length;
});
