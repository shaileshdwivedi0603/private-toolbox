import { $, el, setStatus, download, filePicker, formatBytes } from "../ui.js";
import { parsePageRanges } from "../lib/pages.js";
import { makeZip } from "../lib/zip.js";
import { openPdf } from "../pdfjs.js";

let pdf = null, name = "";
let results = []; // { name, blob }

filePicker($("#drop"), $("#file"), async ([file]) => {
  if (!file) return;
  results = [];
  $("#results").replaceChildren();
  $("#zip").hidden = true;
  try {
    pdf = await openPdf(file);
    name = file.name.replace(/\.pdf$/i, "");
    setStatus($("#info"), `${file.name}: ${pdf.numPages} page${pdf.numPages === 1 ? "" : "s"}, ${formatBytes(file.size)}`, "ok");
    $("#pages").value = pdf.numPages > 1 ? `1-${pdf.numPages}` : "1";
    $("#convert").disabled = false;
  } catch (e) {
    pdf = null;
    $("#convert").disabled = true;
    setStatus($("#info"), e.message, "error");
  }
});

async function renderPage(number, scale, type) {
  const page = await pdf.getPage(number);
  const viewport = page.getViewport({ scale });
  const canvas = el("canvas", { width: Math.ceil(viewport.width), height: Math.ceil(viewport.height) });
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff"; // PDFs assume white paper; JPEG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport, background: "#ffffff" }).promise;
  page.cleanup();
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.92));
}

$("#convert").addEventListener("click", async () => {
  const type = $("#format").value;
  const ext = type === "image/png" ? "png" : "jpg";
  const scale = Number($("#dpi").value) / 72;
  let numbers;
  try {
    numbers = parsePageRanges($("#pages").value, pdf.numPages).flat().map((i) => i + 1);
  } catch (e) { setStatus($("#status"), e.message, "error"); return; }
  $("#convert").disabled = true;
  results.forEach((r) => URL.revokeObjectURL(r.url));
  results = [];
  $("#results").replaceChildren();
  try {
    for (const [k, n] of numbers.entries()) {
      setStatus($("#status"), `Rendering page ${n} (${k + 1} of ${numbers.length})…`);
      const blob = await renderPage(n, scale, type);
      const file = { name: `${name}-page-${String(n).padStart(String(pdf.numPages).length, "0")}.${ext}`, blob, url: URL.createObjectURL(blob) };
      results.push(file);
      const save = el("button", { type: "button", class: "copy" }, "Save");
      save.addEventListener("click", () => download(blob, file.name));
      $("#results").append(el("figure", { class: "page-thumb" }, el("img", { src: file.url, alt: `Page ${n}` }),
        el("figcaption", {}, `Page ${n} · ${formatBytes(blob.size)} `, save)));
    }
    const total = results.reduce((s, r) => s + r.blob.size, 0);
    setStatus($("#status"), `✓ ${results.length} image${results.length === 1 ? "" : "s"}, ${formatBytes(total)} in all`, "ok");
    $("#zip").hidden = results.length < 2;
  } catch (e) {
    setStatus($("#status"), `Couldn't render this PDF: ${e.message}`, "error");
  }
  $("#convert").disabled = false;
});

$("#zip").addEventListener("click", async () => {
  const files = await Promise.all(results.map(async (r) => ({ name: r.name, bytes: new Uint8Array(await r.blob.arrayBuffer()) })));
  download(new Blob([makeZip(files)], { type: "application/zip" }), `${name}-pages.zip`);
});
