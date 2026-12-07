import { $, setStatus, download, debounce, takeHandoff } from "../ui.js";

const qrcode = window.qrcode; // loaded from assets/vendor/qrcode.js
qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"]; // so accents and emoji encode correctly
const MARGIN = 4; // the quiet zone around the code, in modules (the standard minimum)
let qr = null;

function make() {
  const text = $("#text").value;
  if (!text) {
    qr = null;
    setStatus($("#status"), "Type something to encode");
    $("#canvas").width = 0;
    return;
  }
  try {
    qr = qrcode(0, $("#ecc").value); // 0 = choose the smallest size that fits
    qr.addData(text, "Byte");
    qr.make();
  } catch (e) {
    qr = null;
    setStatus($("#status"), "Too much text for one QR code. Shorten it or lower the error correction.", "error");
    $("#canvas").width = 0;
    return;
  }
  const n = qr.getModuleCount(), scale = Number($("#scale").value), size = (n + 2 * MARGIN) * scale;
  const canvas = $("#canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#000000";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) ctx.fillRect((c + MARGIN) * scale, (r + MARGIN) * scale, scale, scale);
    }
  }
  setStatus($("#status"), `${new TextEncoder().encode(text).length} bytes · ${n}×${n} modules`, "ok");
}

function svg() {
  const n = qr.getModuleCount(), size = n + 2 * MARGIN;
  let path = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) if (qr.isDark(r, c)) path += `M${c + MARGIN} ${r + MARGIN}h1v1h-1z`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">` +
    `<rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
}

$("#png").addEventListener("click", () => {
  if (qr) $("#canvas").toBlob((blob) => download(blob, "qr-code.png"), "image/png");
});
$("#svg").addEventListener("click", () => {
  if (qr) download(new Blob([svg()], { type: "image/svg+xml" }), "qr-code.svg");
});
$("#text").addEventListener("input", debounce(make, 120));
for (const id of ["#ecc", "#scale"]) $(id).addEventListener("change", make);
const handoff = takeHandoff("qr"); // from "Paste anything" on the home page
if (handoff) $("#text").value = handoff.text.trim();
make();
