import { $, setStatus, copyButton, download, el, takeHandoff } from "../ui.js";
import { parseToml, toToml } from "../lib/toml.js";

const input = $("#input"), output = $("#output"), status = $("#status");
let kind = "toml";

function toJson() {
  try {
    output.value = JSON.stringify(parseToml(input.value), null, 2);
    kind = "json";
    setStatus(status, "✓ Valid TOML, converted to JSON. Dates and times are kept as text.", "ok");
  } catch (e) {
    setStatus(status, `TOML error: ${e.message}`, "error");
  }
}

function fromJson() {
  let value;
  try { value = JSON.parse(input.value); } catch (e) { setStatus(status, `Invalid JSON: ${e.message}`, "error"); return; }
  try {
    output.value = toToml(value);
    kind = "toml";
    setStatus(status, "✓ Converted to TOML", "ok");
  } catch (e) {
    setStatus(status, e.message, "error");
  }
}

$("#to-json").addEventListener("click", toJson);
$("#to-toml").addEventListener("click", fromJson);
$("#output-actions").append(copyButton(() => output.value), (() => {
  const b = el("button", { type: "button", class: "copy" }, "Download");
  b.addEventListener("click", () => download(new Blob([output.value], { type: "text/plain" }), kind === "json" ? "converted.json" : "converted.toml"));
  return b;
})());
const handoff = takeHandoff("toml"); // from "Paste anything" on the home page
if (handoff) { input.value = handoff.text; toJson(); }
