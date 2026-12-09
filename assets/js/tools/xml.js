import { $, setStatus, copyButton, download, el, takeHandoff } from "../ui.js";
import { formatXml, parseXml, xmlStats } from "../lib/xml.js";

const input = $("#input"), output = $("#output"), status = $("#status");
const indent = () => ($("#indent").value === "tab" ? "\t" : " ".repeat(Number($("#indent").value)));

function run(minify) {
  try {
    output.value = formatXml(input.value, minify ? null : indent());
    const s = xmlStats(parseXml(input.value));
    setStatus(status, `✓ Well-formed: ${s.elements.toLocaleString()} elements, ${s.attributes.toLocaleString()} attributes, ${s.depth} levels deep`, "ok");
  } catch (e) {
    setStatus(status, e.message, "error");
  }
}

$("#format").addEventListener("click", () => run(false));
$("#minify").addEventListener("click", () => run(true));
$("#indent").addEventListener("change", () => run(false));
$("#output-actions").append(copyButton(() => output.value), (() => {
  const b = el("button", { type: "button", class: "copy" }, "Download");
  b.addEventListener("click", () => download(new Blob([output.value], { type: "application/xml" }), "formatted.xml"));
  return b;
})());
const handoff = takeHandoff("xml"); // from "Paste anything" on the home page
if (handoff) { input.value = handoff.text; run(false); }
