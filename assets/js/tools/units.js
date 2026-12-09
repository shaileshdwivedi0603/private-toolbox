import { $, el, setStatus, copyButton } from "../ui.js";
import { CATEGORIES, convert, formatNumber } from "../lib/units.js";

const DEFAULT_FROM = { length: "km", mass: "kg", temperature: "°C", volume: "l", area: "m²", speed: "km/h", time: "h", data: "GB", pressure: "bar", energy: "kcal" };
let category = "length";

function fillUnits() {
  $("#from").replaceChildren(...CATEGORIES[category].units.map(([sym, name]) =>
    el("option", { value: sym, selected: sym === DEFAULT_FROM[category] }, `${name} (${sym})`)));
}

function update() {
  const raw = $("#value").value.trim().replace(/,/g, "");
  const value = Number(raw);
  if (!raw || !Number.isFinite(value)) {
    setStatus($("#status"), raw ? "Enter a number, for example 12.5" : "", raw ? "error" : "");
    $("#results").replaceChildren();
    return;
  }
  const from = $("#from").value;
  try {
    const rows = CATEGORIES[category].units.map(([sym, name]) => {
      const out = formatNumber(convert(value, from, sym, category));
      return el("tr", { class: sym === from ? "current" : "" }, el("th", { scope: "row" }, `${name} (${sym})`),
        el("td", { class: "mono" }, out), el("td", {}, copyButton(() => out.replace(/,/g, ""))));
    });
    setStatus($("#status"), "");
    $("#results").replaceChildren(el("table", { class: "kv" }, el("tbody", {}, ...rows)));
  } catch (e) {
    setStatus($("#status"), e.message, "error");
    $("#results").replaceChildren();
  }
}

for (const [key, c] of Object.entries(CATEGORIES)) {
  const chip = el("button", { type: "button", class: "chip", "data-category": key, "aria-pressed": String(key === category) }, c.label);
  chip.addEventListener("click", () => {
    category = key;
    document.querySelectorAll("#categories .chip").forEach((x) => x.setAttribute("aria-pressed", String(x === chip)));
    fillUnits();
    update();
  });
  $("#categories").append(chip);
}
$("#value").addEventListener("input", update);
$("#from").addEventListener("change", update);
fillUnits();
update();
