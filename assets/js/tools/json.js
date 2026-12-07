import { $, setStatus, copyButton, download, el, takeHandoff } from "../ui.js";

const input = $("#input"), output = $("#output"), status = $("#status");
const yaml = window.jsyaml; // loaded from assets/vendor/js-yaml.min.js

const indent = () => ($("#indent").value === "tab" ? "\t" : Number($("#indent").value));

function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((k) => [k, sortKeys(value[k])]));
  }
  return value;
}

// Turns "Unexpected token } in JSON at position 42" into a line and column
function explain(error, text) {
  const pos = /position (\d+)/.exec(error.message);
  if (!pos) return error.message;
  const before = text.slice(0, Number(pos[1]));
  const line = before.split("\n").length;
  const column = before.length - before.lastIndexOf("\n");
  return `${error.message.replace(/ in JSON at position \d+.*$/, "")} (line ${line}, column ${column})`;
}

function parseJson() {
  const text = input.value;
  if (!text.trim()) throw new Error("Paste some JSON first");
  try {
    const value = JSON.parse(text);
    return $("#sort").checked ? sortKeys(value) : value;
  } catch (e) {
    throw new Error(`Invalid JSON: ${explain(e, text)}`);
  }
}

function show(text, message) {
  output.value = text;
  setStatus(status, message, "ok");
}

function run(action) {
  try {
    action();
  } catch (e) {
    output.value = "";
    setStatus(status, e.message, "error");
  }
}

$("#format").addEventListener("click", () => run(() => {
  show(JSON.stringify(parseJson(), null, indent()), "✓ Valid JSON, formatted");
}));
$("#minify").addEventListener("click", () => run(() => {
  const text = JSON.stringify(parseJson());
  show(text, `✓ Valid JSON, minified to ${text.length.toLocaleString()} characters`);
}));
$("#to-yaml").addEventListener("click", () => run(() => {
  const width = indent() === "\t" ? 2 : indent(); // YAML doesn't allow tabs
  show(yaml.dump(parseJson(), { indent: width, lineWidth: -1, noRefs: true }), "✓ Converted JSON to YAML");
}));
$("#to-json").addEventListener("click", () => run(() => {
  if (!input.value.trim()) throw new Error("Paste some YAML first");
  let value;
  try {
    value = yaml.load(input.value, { schema: yaml.JSON_SCHEMA });
  } catch (e) {
    throw new Error(`Invalid YAML: ${e.reason || e.message}${e.mark ? ` (line ${e.mark.line + 1}, column ${e.mark.column + 1})` : ""}`);
  }
  if ($("#sort").checked) value = sortKeys(value);
  show(JSON.stringify(value, null, indent()), "✓ Converted YAML to JSON");
}));

$("#output-actions").append(
  copyButton(() => output.value),
  " ",
  (() => {
    const b = el("button", { type: "button", class: "copy" }, "Download");
    b.addEventListener("click", () => {
      if (!output.value) return;
      const isJson = /^\s*[[{"\d-]|^\s*(true|false|null)\s*$/.test(output.value);
      download(new Blob([output.value], { type: "text/plain" }), isJson ? "formatted.json" : "converted.yaml");
    });
    return b;
  })(),
);

// Ctrl/Cmd+Enter formats
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) $("#format").click();
});

// Text pasted on the home page ("Paste anything")
const handoff = takeHandoff("json");
if (handoff) {
  input.value = handoff.text;
  $(handoff.options.action === "to-json" ? "#to-json" : "#format").click();
}
