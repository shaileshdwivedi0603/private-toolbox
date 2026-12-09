import { $, el, copyButton } from "../ui.js";
import { CASES, convertCase } from "../lib/text.js";

function update() {
  const text = $("#input").value;
  $("#results").replaceChildren(el("table", { class: "kv" }, el("tbody", {}, ...CASES.map(([name, fn]) => {
    const value = convertCase(text, fn);
    return el("tr", {}, el("th", { scope: "row" }, name),
      el("td", {}, el("div", { class: "case-row" }, el("span", { class: "mono pre" }, value), copyButton(() => value))));
  }))));
}

$("#input").addEventListener("input", update);
update();
