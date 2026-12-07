import { $, el, setStatus, copyButton, debounce, filePicker, formatBytes, takeHandoff } from "../ui.js";

const ALGORITHMS = ["SHA-1", "SHA-256", "SHA-384", "SHA-512"];
let current = {}; // algorithm -> hex of the latest input

const toHex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");

async function hashBytes(bytes, label) {
  if (!crypto.subtle) {
    setStatus($("#status"), "Hashing needs a secure page (https or localhost).", "error");
    return;
  }
  const results = await Promise.all(ALGORITHMS.map((a) => crypto.subtle.digest(a, bytes)));
  current = Object.fromEntries(ALGORITHMS.map((a, i) => [a, toHex(results[i])]));
  setStatus($("#status"), label, "ok");
  $("#hashes").replaceChildren(el("table", { class: "data" },
    el("tbody", {}, ...ALGORITHMS.map((a) => el("tr", {},
      el("th", { scope: "row" }, a + (a === "SHA-1" ? " (legacy)" : "")),
      el("td", { class: "mono" }, current[a]),
      el("td", {}, copyButton(() => current[a])))))));
  verify();
}

function verify() {
  const expected = $("#expected").value.trim().toLowerCase().replace(/^sha\d*[:=]\s*/, "");
  if (!expected || !Object.keys(current).length) { setStatus($("#verify"), ""); return; }
  const match = ALGORITHMS.find((a) => current[a] === expected);
  setStatus($("#verify"), match ? `✓ Matches the ${match} hash` : "✕ Doesn't match any of the hashes above", match ? "ok" : "error");
}

$("#text").addEventListener("input", debounce(() => {
  const bytes = new TextEncoder().encode($("#text").value);
  hashBytes(bytes, `Hashes of the text (${formatBytes(bytes.length)} as UTF-8)`);
}, 150));

filePicker($("#drop"), $("#file"), async ([file]) => {
  if (!file) return;
  setStatus($("#status"), `Reading ${file.name}…`);
  hashBytes(await file.arrayBuffer(), `Hashes of ${file.name} (${formatBytes(file.size)})`);
});
$("#expected").addEventListener("input", verify);

// A checksum pasted on the home page goes into "Verify"; then the user adds the file
const handoff = takeHandoff("hash");
if (handoff) {
  $("#expected").value = handoff.text.trim();
  setStatus($("#status"), "Checksum ready to verify: now drop the file (or type the text) it belongs to.", "ok");
}
