import { $, setStatus, download, filePicker, formatBytes } from "../ui.js";
import { numberText, placeText, placeWatermark } from "../lib/pdfstamp.js";

const { PDFDocument, StandardFonts, rgb, degrees } = window.PDFLib; // loaded from assets/vendor/pdf-lib.min.js

const COLORS = { gray: rgb(0.45, 0.45, 0.45), red: rgb(0.8, 0.1, 0.1), blue: rgb(0.1, 0.3, 0.8), black: rgb(0, 0, 0) };
let file = null;

filePicker($("#drop"), $("#file"), ([f]) => {
  if (!f) return;
  file = f;
  setStatus($("#info"), `${f.name} (${formatBytes(f.size)})`, "ok");
  $("#apply").disabled = false;
});

const show = () => {
  $("#number-options").hidden = !$("#numbers").checked;
  $("#mark-options").hidden = !$("#watermark").checked;
  $("#opacity-value").textContent = `${Math.round(Number($("#opacity").value) * 100)}%`;
};
for (const id of ["#numbers", "#watermark", "#opacity"]) $(id).addEventListener("input", show);
show();

$("#apply").addEventListener("click", async () => {
  if (!$("#numbers").checked && !$("#watermark").checked) { setStatus($("#status"), "Choose page numbers, a watermark, or both", "error"); return; }
  $("#apply").disabled = true;
  setStatus($("#status"), "Working…");
  try {
    let doc;
    try { doc = await PDFDocument.load(await file.arrayBuffer()); } catch (e) {
      throw new Error(/encrypt/i.test(e.message) ? "This PDF is password-protected. Remove the password first." : "This file couldn't be read as a PDF");
    }
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const pages = doc.getPages();
    const skipFirst = $("#skip-first").checked;
    const first = Number($("#start").value) || 1;
    const total = pages.length - (skipFirst ? 1 : 0) + first - 1;
    pages.forEach((page, i) => {
      const box = page.getMediaBox();
      const geometry = { W: box.width, H: box.height, x0: box.x, y0: box.y, rotation: page.getRotation().angle };
      if ($("#watermark").checked) {
        const text = $("#mark-text").value.trim() || "CONFIDENTIAL";
        const size = Number($("#mark-size").value);
        const width = bold.widthOfTextAtSize(text, size), height = bold.heightAtSize(size);
        const at = placeWatermark(geometry, width, height, Number($("#mark-angle").value));
        page.drawText(text, { x: at.x, y: at.y, size, font: bold, color: COLORS[$("#mark-color").value], opacity: Number($("#opacity").value), rotate: degrees(at.rotate) });
      }
      if ($("#numbers").checked && !(skipFirst && i === 0)) {
        const text = numberText($("#format").value, i + first - (skipFirst ? 1 : 0), total);
        const size = Number($("#size").value);
        const width = font.widthOfTextAtSize(text, size), height = font.heightAtSize(size);
        const at = placeText(geometry, width, height, $("#position").value);
        page.drawText(text, { x: at.x, y: at.y, size, font, color: COLORS.black, rotate: degrees(at.rotate) });
      }
    });
    const blob = new Blob([await doc.save()], { type: "application/pdf" });
    download(blob, file.name.replace(/\.pdf$/i, "") + "-stamped.pdf");
    setStatus($("#status"), `✓ Saved ${pages.length} pages, ${formatBytes(blob.size)}`, "ok");
  } catch (e) {
    setStatus($("#status"), /WinAnsi cannot encode/.test(e.message)
      ? "The built-in PDF fonts only have Latin letters, so this text (for example Hindi or emoji) can't be drawn yet. Use Latin letters and numbers."
      : e.message, "error");
  }
  $("#apply").disabled = false;
});
