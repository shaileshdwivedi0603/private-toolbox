import { $, el, setStatus, copyButton, download, takeHandoff } from "../ui.js";
import { csvToJson, jsonToCsv, detectDelimiter, DELIMITERS } from "../lib/csv.js";

const input = $("#input"), output = $("#output"), status = $("#status");
let outputKind = "json";

const delimiter = (text) => ($("#delimiter").value === "auto" ? detectDelimiter(text) : $("#delimiter").value);
const delimiterName = (d) => DELIMITERS.find((x) => x[0] === d)?.[1].toLowerCase() || "comma";

function toJson() {
  const text = input.value;
  if (!text.trim()) { setStatus(status, "Paste some CSV first", "error"); return; }
  try {
    const d = delimiter(text);
    const rows = csvToJson(text, { header: $("#header").checked, types: $("#types").checked, delimiter: d });
    output.value = JSON.stringify(rows, null, 2);
    outputKind = "json";
    setStatus(status, `${rows.length.toLocaleString()} row${rows.length === 1 ? "" : "s"} converted (${delimiterName(d)}-separated)`, "ok");
  } catch (e) {
    setStatus(status, e.message, "error");
  }
}

function toCsv() {
  const text = input.value;
  if (!text.trim()) { setStatus(status, "Paste some JSON first", "error"); return; }
  let value;
  try { value = JSON.parse(text); } catch (e) { setStatus(status, `Invalid JSON: ${e.message}`, "error"); return; }
  try {
    const d = $("#delimiter").value === "auto" ? "," : $("#delimiter").value;
    output.value = jsonToCsv(value, d);
    outputKind = "csv";
    const rows = Array.isArray(value) ? value.length : 1;
    setStatus(status, `${rows.toLocaleString()} row${rows === 1 ? "" : "s"} converted`, "ok");
  } catch (e) {
    setStatus(status, e.message, "error");
  }
}

$("#to-json").addEventListener("click", toJson);
$("#to-csv").addEventListener("click", toCsv);
$("#open").addEventListener("click", () => $("#file").click());
$("#file").addEventListener("change", async () => {
  const [file] = $("#file").files;
  $("#file").value = "";
  if (!file) return;
  input.value = await file.text();
  if (/^\s*[[{]/.test(input.value)) toCsv(); else toJson();
});
$("#output-actions").append(copyButton(() => output.value), (() => {
  const b = el("button", { type: "button", class: "copy" }, "Download");
  b.addEventListener("click", () => download(new Blob([output.value], { type: outputKind === "json" ? "application/json" : "text/csv" }), `converted.${outputKind}`));
  return b;
})());
const handoff = takeHandoff("csv"); // from "Paste anything" on the home page
if (handoff) { input.value = handoff.text; toJson(); }
