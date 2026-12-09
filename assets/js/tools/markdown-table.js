import { $, el, setStatus, copyButton, debounce } from "../ui.js";
import { parseCsv, detectDelimiter, toCsv, toMarkdownTable, parseMarkdownTable } from "../lib/csv.js";

const EXAMPLE = "Name\tRole\tJoined\nAsha\tSRE\t2024\nRavi\tDeveloper\t2022\n";
let align = [];

function preview(rows) {
  const cols = Math.max(...rows.map((r) => r.length));
  const cell = (tag, v, i) => {
    const c = el(tag, {}, v ?? "");
    if (align[i]) c.style.textAlign = align[i]; // through the style object, which the page's policy allows
    return c;
  };
  $("#preview").replaceChildren(el("table", { class: "data" },
    el("thead", {}, el("tr", {}, ...Array.from({ length: cols }, (_, i) => cell("th", rows[0][i], i)))),
    el("tbody", {}, ...rows.slice(1).map((r) => el("tr", {}, ...Array.from({ length: cols }, (_, i) => cell("td", r[i], i)))))));
}

function renderAlign(cols, names) {
  align = Array.from({ length: cols }, (_, i) => align[i] || "");
  $("#align").replaceChildren(el("span", { class: "hint" }, "Alignment:"), ...names.slice(0, cols).map((name, i) => {
    const select = el("select", { "aria-label": `Alignment of ${name || `column ${i + 1}`}` },
      ...[["", "Default"], ["left", "Left"], ["center", "Center"], ["right", "Right"]].map(([v, label]) =>
        el("option", { value: v, selected: align[i] === v }, `${name || `Column ${i + 1}`}: ${label}`)));
    select.addEventListener("change", () => { align[i] = select.value; update(); });
    return select;
  }));
}

function update() {
  const text = $("#input").value;
  if (!text.trim()) { $("#output").value = ""; setStatus($("#status"), ""); $("#preview").replaceChildren(); $("#align").replaceChildren(); return; }
  try {
    let rows;
    if (/^\s*\|?.*\|.*\n\s*\|?\s*:?-+/.test(text)) {
      const table = parseMarkdownTable(text);
      rows = table.rows;
      align = table.align;
      $("#output").value = toCsv(rows);
      $("#output-label").textContent = "CSV";
      $("#align").replaceChildren();
      setStatus($("#status"), `Read a Markdown table: ${rows.length - 1} rows × ${rows[0].length} columns, converted to CSV`, "ok");
    } else {
      rows = parseCsv(text, detectDelimiter(text));
      if (!rows.length) throw new Error("Nothing to convert");
      const cols = Math.max(...rows.map((r) => r.length));
      renderAlign(cols, rows[0]);
      $("#output").value = toMarkdownTable(rows, align);
      $("#output-label").textContent = "Markdown";
      setStatus($("#status"), `${rows.length - 1} rows × ${cols} columns (the first row is the header)`, "ok");
    }
    preview(rows);
  } catch (e) {
    setStatus($("#status"), e.message, "error");
    $("#output").value = "";
    $("#preview").replaceChildren();
  }
}

$("#input").addEventListener("input", debounce(() => { align = []; update(); }, 150));
$("#output-actions").append(copyButton(() => $("#output").value));
$("#input").value = EXAMPLE;
update();
