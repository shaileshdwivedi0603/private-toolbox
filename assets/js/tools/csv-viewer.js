import { $, el, setStatus, filePicker, formatBytes, debounce } from "../ui.js";
import { parseCsv, detectDelimiter, headerNames, DELIMITERS } from "../lib/csv.js";

const PAGE = 200;
let source = ""; // the CSV text, kept only in this tab's memory
let names = [], rows = [], shown = [];
let sort = { column: -1, asc: true };
let page = 0;

const isNumber = (v) => v !== "" && /^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(v.replace(/,/g, ""));
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function load() {
  if (!source.trim()) { $("#view").hidden = true; setStatus($("#status"), ""); return; }
  try {
    const d = $("#delimiter").value === "auto" ? detectDelimiter(source) : $("#delimiter").value;
    const all = parseCsv(source, d);
    const width = Math.max(0, ...all.map((r) => r.length));
    const header = $("#header").checked;
    names = header ? headerNames(all[0] || [], width) : Array.from({ length: width }, (_, i) => `Column ${i + 1}`);
    rows = (header ? all.slice(1) : all).map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ""));
    sort = { column: -1, asc: true };
    setStatus($("#status"), `${rows.length.toLocaleString()} rows × ${width} columns (${DELIMITERS.find((x) => x[0] === d)[1].toLowerCase()}-separated)`, "ok");
    $("#view").hidden = false;
    renderColumns();
    apply();
  } catch (e) {
    setStatus($("#status"), e.message, "error");
    $("#view").hidden = true;
  }
}

function apply() {
  const words = $("#filter").value.toLowerCase().split(/\s+/).filter(Boolean);
  shown = rows.filter((r) => words.every((w) => r.some((v) => v.toLowerCase().includes(w))));
  if (sort.column >= 0) {
    const c = sort.column;
    const numeric = shown.every((r) => r[c] === "" || isNumber(r[c]));
    shown.sort((a, b) => {
      const x = a[c], y = b[c];
      const result = numeric ? (x === "" ? -Infinity : Number(x.replace(/,/g, ""))) - (y === "" ? -Infinity : Number(y.replace(/,/g, ""))) : collator.compare(x, y);
      return sort.asc ? result : -result;
    });
  }
  page = 0;
  renderTable();
}

function renderTable() {
  const start = page * PAGE;
  const slice = shown.slice(start, start + PAGE);
  const head = el("tr", {}, el("th", { class: "rownum" }, "#"), ...names.map((name, i) => {
    const b = el("button", { type: "button", class: "sort", "aria-label": `Sort by ${name}` }, name, sort.column === i ? (sort.asc ? " ▲" : " ▼") : "");
    b.addEventListener("click", () => {
      sort = { column: i, asc: sort.column === i ? !sort.asc : true };
      apply();
    });
    return el("th", { "aria-sort": sort.column === i ? (sort.asc ? "ascending" : "descending") : null }, b);
  }));
  $("#table").replaceChildren(el("table", { class: "data" }, el("thead", {}, head),
    el("tbody", {}, ...slice.map((r, i) => el("tr", {}, el("td", { class: "rownum" }, start + i + 1), ...r.map((v) => el("td", { class: isNumber(v) ? "num" : "" }, v)))))));
  $("#count").textContent = shown.length
    ? `Showing ${(start + 1).toLocaleString()}–${(start + slice.length).toLocaleString()} of ${shown.length.toLocaleString()}${shown.length < rows.length ? ` (filtered from ${rows.length.toLocaleString()})` : ""}`
    : "No rows match";
  const pages = Math.ceil(shown.length / PAGE);
  const nav = (label, target, disabled) => {
    const b = el("button", { type: "button", disabled }, label);
    b.addEventListener("click", () => { page = target; renderTable(); });
    return b;
  };
  $("#pager").replaceChildren(...(pages > 1 ? [nav("← Previous", page - 1, page === 0), el("span", { class: "hint" }, `Page ${page + 1} of ${pages}`), nav("Next →", page + 1, page >= pages - 1)] : []));
}

function renderColumns() {
  $("#columns").replaceChildren(el("table", { class: "data" },
    el("thead", {}, el("tr", {}, ...["Column", "Type", "Empty", "Distinct", "Min", "Max"].map((h) => el("th", {}, h)))),
    el("tbody", {}, ...names.map((name, c) => {
      const values = rows.map((r) => r[c]);
      const filled = values.filter((v) => v.trim() !== "");
      const numeric = filled.length > 0 && filled.every(isNumber);
      const nums = numeric ? filled.map((v) => Number(v.replace(/,/g, ""))) : [];
      let min = "", max = "";
      if (numeric) {
        min = nums.reduce((a, b) => Math.min(a, b)); max = nums.reduce((a, b) => Math.max(a, b));
      } else if (filled.length) {
        const sorted = [...filled].sort(collator.compare);
        [min, max] = [sorted[0], sorted[sorted.length - 1]];
      }
      return el("tr", {}, el("td", {}, el("strong", {}, name)), el("td", {}, filled.length ? (numeric ? "Number" : "Text") : "Empty"),
        el("td", {}, (values.length - filled.length).toLocaleString()), el("td", {}, new Set(filled).size.toLocaleString()),
        el("td", { class: "mono" }, String(min).slice(0, 40)), el("td", { class: "mono" }, String(max).slice(0, 40)));
    }))));
}

filePicker($("#drop"), $("#file"), async ([file]) => {
  if (!file) return;
  setStatus($("#status"), `Reading ${file.name} (${formatBytes(file.size)})…`);
  source = await file.text();
  $("#paste").value = "";
  load();
});
$("#paste").addEventListener("input", debounce(() => { source = $("#paste").value; load(); }, 250));
$("#header").addEventListener("change", load);
$("#delimiter").addEventListener("change", load);
$("#filter").addEventListener("input", debounce(apply, 150));
