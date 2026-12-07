import { $, setStatus, download, filePicker, formatBytes, debounce } from "../ui.js";

const EXT = { "image/jpeg": "jpg", "image/webp": "webp", "image/png": "png" };
let source = null, sourceFile = null, result = null, previewUrl = null;

// Largest size that fits within max x max, keeping the aspect ratio
function targetSize(w, h, max) {
  if (!max || (w <= max && h <= max)) return [w, h];
  const scale = max / Math.max(w, h);
  return [Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale))];
}

async function convert() {
  if (!source) return;
  const type = $("#format").value;
  const [w, h] = targetSize(source.width, source.height, Number($("#max").value) || 0);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (type === "image/jpeg") { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, h); } // JPEG has no transparency
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, w, h);
  result = await new Promise((resolve) => canvas.toBlob(resolve, type, Number($("#quality").value) / 100));
  if (!result || result.type !== type) {
    setStatus($("#status"), `This browser can't save ${EXT[type].toUpperCase()} images. Try another format.`, "error");
    $("#save").disabled = true;
    return;
  }
  const change = 100 * (1 - result.size / sourceFile.size);
  setStatus($("#status"),
    `${source.width}×${source.height}, ${formatBytes(sourceFile.size)} → ${w}×${h}, ${formatBytes(result.size)} ` +
    (change >= 0 ? `(${change.toFixed(0)}% smaller)` : `(${(-change).toFixed(0)}% larger: try lower quality or JPEG/WebP)`),
    change >= 0 ? "ok" : "warn");
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(result);
  $("#result-img").src = previewUrl;
  $("#preview").hidden = false;
  $("#save").disabled = false;
}

filePicker($("#drop"), $("#file"), async ([file]) => {
  if (!file) return;
  try {
    source = await createImageBitmap(file);
    sourceFile = file;
    convert();
  } catch (e) {
    source = null;
    setStatus($("#status"), `${file.name} couldn't be opened as an image in this browser (HEIC/RAW photos usually aren't supported).`, "error");
  }
});

$("#quality").addEventListener("input", () => { $("#quality-value").textContent = $("#quality").value; });
const later = debounce(convert, 250);
for (const id of ["#quality", "#max"]) $(id).addEventListener("input", later);
$("#format").addEventListener("change", () => {
  $("#quality").disabled = $("#format").value === "image/png";
  convert();
});
$("#save").addEventListener("click", () => {
  if (result) download(result, `${sourceFile.name.replace(/\.[^.]+$/, "")}.${EXT[result.type]}`);
});
