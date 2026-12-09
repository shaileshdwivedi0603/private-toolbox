import { $, el, setStatus, download, filePicker, formatBytes } from "../ui.js";
import { layoutImage, jpegOrientation } from "../lib/pdfstamp.js";

const { PDFDocument } = window.PDFLib; // loaded from assets/vendor/pdf-lib.min.js

const files = [];

function render() {
  $("#list").replaceChildren(...files.map((file, i) => {
    const button = (label, title, action, disabled) => {
      const b = el("button", { type: "button", title, "aria-label": `${title}: ${file.name}`, disabled }, label);
      b.addEventListener("click", () => { action(); render(); });
      return b;
    };
    return el("li", {}, el("span", { class: "name" }, `${i + 1}. ${file.name}`), el("span", { class: "hint" }, formatBytes(file.size)),
      button("↑", "Move up", () => files.splice(i - 1, 0, ...files.splice(i, 1)), i === 0),
      button("↓", "Move down", () => files.splice(i + 1, 0, ...files.splice(i, 1)), i === files.length - 1),
      button("✕", "Remove", () => files.splice(i, 1)));
  }));
  $("#make").disabled = !files.length;
}

filePicker($("#drop"), $("#file"), (picked) => {
  const images = picked.filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name));
  files.push(...images);
  setStatus($("#status"), images.length < picked.length ? `Skipped ${picked.length - images.length} file(s) that aren't images` : "", images.length < picked.length ? "warn" : "");
  render();
});

// Any image the browser can show -> PNG or JPEG bytes that pdf-lib can embed (upright)
async function redraw(file, asJpeg) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const canvas = el("canvas", { width: bitmap.width, height: bitmap.height });
  canvas.getContext("2d").drawImage(bitmap, 0, 0);
  bitmap.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, asJpeg ? "image/jpeg" : "image/png", 0.92));
  return new Uint8Array(await blob.arrayBuffer());
}

async function embed(pdf, file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50;
  if (isJpeg && jpegOrientation(bytes) === 1) return pdf.embedJpg(bytes); // as is: no quality loss
  if (isPng) return pdf.embedPng(bytes);
  try {
    return isJpeg ? pdf.embedJpg(await redraw(file, true)) : pdf.embedPng(await redraw(file, false));
  } catch (e) {
    throw new Error(`${file.name} couldn't be read as an image`);
  }
}

$("#make").addEventListener("click", async () => {
  $("#make").disabled = true;
  setStatus($("#status"), "Making the PDF…");
  try {
    const pdf = await PDFDocument.create();
    for (const file of files) {
      const image = await embed(pdf, file);
      const l = layoutImage(image.width, image.height, $("#size").value, $("#orientation").value, Number($("#margin").value));
      pdf.addPage([l.pageW, l.pageH]).drawImage(image, { x: l.x, y: l.y, width: l.w, height: l.h });
    }
    const blob = new Blob([await pdf.save()], { type: "application/pdf" });
    download(blob, files.length === 1 ? files[0].name.replace(/\.[^.]+$/, ".pdf") : "images.pdf");
    setStatus($("#status"), `✓ Made a ${files.length}-page PDF, ${formatBytes(blob.size)}`, "ok");
  } catch (e) {
    setStatus($("#status"), e.message, "error");
  }
  $("#make").disabled = !files.length;
});
