import { $, setStatus, copyButton, debounce, takeHandoff } from "../ui.js";
import { formatSql, minifySql } from "../lib/sql.js";

const input = $("#input"), output = $("#output");
let mode = "format";

function run() {
  if (!input.value.trim()) { output.value = ""; setStatus($("#status"), ""); return; }
  const indent = $("#indent").value === "tab" ? "\t" : " ".repeat(Number($("#indent").value));
  output.value = mode === "minify" ? minifySql(input.value) : formatSql(input.value, { indent, upper: $("#upper").checked });
  const statements = (output.value.match(/;/g) || []).length;
  setStatus($("#status"), mode === "minify" ? "Minified to one line" : `Formatted${statements > 1 ? ` ${statements} statements` : ""}`, "ok");
}

$("#format").addEventListener("click", () => { mode = "format"; run(); });
$("#minify").addEventListener("click", () => { mode = "minify"; run(); });
input.addEventListener("input", debounce(run, 200));
for (const id of ["#indent", "#upper"]) $(id).addEventListener("change", run);
$("#output-actions").append(copyButton(() => output.value));
const handoff = takeHandoff("sql"); // from "Paste anything" on the home page
if (handoff) input.value = handoff.text;
run();
