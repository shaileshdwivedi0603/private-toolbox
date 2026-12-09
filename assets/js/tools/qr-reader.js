import { $, el, setStatus, filePicker, kvTable, copyButton } from "../ui.js";
import { describeQr } from "../lib/qrcontent.js";

const jsQR = window.jsQR; // loaded from assets/vendor/jsQR.js
const canvas = el("canvas");
const ctx = canvas.getContext("2d", { willReadFrequently: true });

// Draws an image or video frame (scaled down if large) and looks for a QR code
function scan(source, width, height, maxSide, thorough) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(data, canvas.width, canvas.height, { inversionAttempts: thorough ? "attemptBoth" : "dontInvert" });
}

function show(text) {
  const info = describeQr(text);
  const rows = [["Type", info.kind], ...info.rows];
  $("#result").replaceChildren(
    kvTable(rows),
    info.warning ? el("p", { class: "status warn" }, `⚠ ${info.warning}`) : null,
    el("div", { class: "field" }, el("label", { for: "raw" }, "Exact contents ", copyButton(() => text)),
      el("textarea", { id: "raw", class: "short", readonly: true, spellcheck: "false" }, text)),
    info.link ? el("p", {}, el("a", { class: "button", href: info.link, rel: "noopener noreferrer", target: "_blank" }, "Open link ↗"),
      el("span", { class: "hint" }, " opens in a new tab only when you click")) : null);
  $("#result-panel").hidden = false;
}

// ---------- from an image ----------
async function readImage(file) {
  if (!file) return;
  setStatus($("#image-status"), "Looking for a QR code…");
  try {
    const bitmap = await createImageBitmap(file);
    const found = scan(bitmap, bitmap.width, bitmap.height, 1600, true) || scan(bitmap, bitmap.width, bitmap.height, 700, true);
    bitmap.close();
    if (!found) {
      setStatus($("#image-status"), "No QR code found. Try a sharper or closer picture, with the whole code in view.", "warn");
      return;
    }
    setStatus($("#image-status"), `✓ Found a QR code in ${file.name || "the pasted image"}`, "ok");
    show(found.data);
  } catch (e) {
    setStatus($("#image-status"), `${file.name || "That"} couldn't be read as an image`, "error");
  }
}
filePicker($("#drop"), $("#file"), ([file]) => readImage(file));
document.addEventListener("paste", (e) => {
  const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith("image/"));
  if (file) { e.preventDefault(); readImage(file); }
});

// ---------- from the camera ----------
// The video goes from the camera to this page's memory only; nothing is recorded or sent.
let stream = null, timer = null;
const video = $("#video");

function stopCamera() {
  clearInterval(timer);
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
  $("#camera-box").hidden = true;
  $("#start").hidden = false;
  $("#stop").hidden = true;
}

$("#start").addEventListener("click", async () => {
  if (!navigator.mediaDevices?.getUserMedia) {
    setStatus($("#camera-status"), "This browser can't use the camera here (it needs a secure https page).", "error");
    return;
  }
  setStatus($("#camera-status"), "Waiting for permission to use the camera…");
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
  } catch (e) {
    setStatus($("#camera-status"), e.name === "NotAllowedError" ? "Camera permission was refused. You can allow it in the browser's site settings, or scan an image instead."
      : e.name === "NotFoundError" ? "No camera found. Scan an image instead." : `The camera couldn't start (${e.name}).`, "error");
    return;
  }
  video.srcObject = stream;
  await video.play().catch(() => {});
  $("#camera-box").hidden = false;
  $("#start").hidden = true;
  $("#stop").hidden = false;
  setStatus($("#camera-status"), "Point the camera at a QR code…");
  timer = setInterval(() => {
    if (!video.videoWidth) return;
    const found = scan(video, video.videoWidth, video.videoHeight, 720, false);
    if (found) {
      stopCamera();
      setStatus($("#camera-status"), "✓ Found a QR code", "ok");
      show(found.data);
    }
  }, 200);
});
$("#stop").addEventListener("click", () => { stopCamera(); setStatus($("#camera-status"), "Camera off"); });
window.addEventListener("pagehide", stopCamera);
