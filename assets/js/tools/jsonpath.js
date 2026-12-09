import { $, el, setStatus, copyButton, debounce } from "../ui.js";
import { query } from "../lib/jsonpath.js";

const EXAMPLE = {
  store: {
    book: [
      { category: "reference", author: "Nigel Rees", title: "Sayings of the Century", price: 8.95 },
      { category: "fiction", author: "Evelyn Waugh", title: "Sword of Honour", price: 12.99 },
      { category: "fiction", author: "Herman Melville", title: "Moby Dick", isbn: "0-553-21311-3", price: 8.99 },
      { category: "fiction", author: "J. R. R. Tolkien", title: "The Lord of the Rings", isbn: "0-395-19395-8", price: 22.99 },
    ],
    bicycle: { color: "red", price: 399 },
  },
};
const SAMPLES = [
  ["All authors", "$..author"], ["Books under 10", "$.store.book[?@.price < 10].title"], ["Last book", "$.store.book[-1]"],
  ["First two", "$.store.book[0:2].title"], ["Books with an ISBN", "$.store.book[?@.isbn]"], ["Every price", "$..price"],
];

let values = [];
function run() {
  const results = $("#results");
  let data;
  try { data = JSON.parse($("#data").value); } catch (e) { setStatus($("#status"), `Invalid JSON: ${e.message}`, "error"); results.replaceChildren(); return; }
  try {
    const found = query(data, $("#path").value);
    values = found.map((f) => f.value);
    setStatus($("#status"), `${found.length} match${found.length === 1 ? "" : "es"}`, found.length ? "ok" : "warn");
    results.replaceChildren(found.length ? el("table", { class: "data" },
      el("thead", {}, el("tr", {}, el("th", {}, "Path"), el("th", {}, "Value"))),
      el("tbody", {}, ...found.slice(0, 500).map((f) => el("tr", {}, el("td", { class: "mono" }, f.path), el("td", { class: "mono pre" }, JSON.stringify(f.value, null, 1).replace(/\n\s*/g, " ")))))) : "");
  } catch (e) {
    values = [];
    setStatus($("#status"), e.message, "error");
    results.replaceChildren();
  }
}

for (const [label, path] of SAMPLES) {
  const b = el("button", { type: "button" }, label);
  b.addEventListener("click", () => { $("#path").value = path; run(); });
  $("#samples").append(b);
}
$("#data").value = JSON.stringify(EXAMPLE, null, 2);
$("#path").addEventListener("input", debounce(run, 150));
$("#data").addEventListener("input", debounce(run, 300));
$("#results-actions").append(copyButton(() => JSON.stringify(values, null, 2), "Copy values as JSON"));
run();
