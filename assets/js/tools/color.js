import { $, el, setStatus, copyButton, takeHandoff } from "../ui.js";
import { parseColor, formats, toHex, contrast, WCAG, readableVariant, scale } from "../lib/color.js";

// Anything else CSS understands (names like "teal", oklch(), lab()…) is read by
// drawing one pixel on a canvas and reading it back.
const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
function read(text) {
  const parsed = parseColor(text);
  if (parsed) return parsed;
  const t = text.trim();
  if (!t) return null;
  ctx.fillStyle = "#010203";
  ctx.fillStyle = t;
  if (ctx.fillStyle === "#010203" && !/^#?010203$/i.test(t)) return null; // not a colour: the browser ignored it
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return { r, g, b, a: Math.round((a / 255) * 1000) / 1000 };
}

// Colours are applied through the style object (CSSOM), which the page's policy allows
const swatch = (c, label) => {
  const s = el("button", { type: "button", class: "swatch", title: `${label || ""} ${toHex(c)}`.trim(), "aria-label": `Use ${toHex(c)}` });
  s.style.backgroundColor = toHex(c);
  s.addEventListener("click", () => { $("#fg").value = toHex(c); update(); });
  return s;
};

function update() {
  const fg = read($("#fg").value), bg = read($("#bg").value);
  if (!fg || !bg) {
    setStatus($("#status"), `Couldn't read the ${!fg ? "color" : "background"}. Try #1f6feb, rgb(31 111 235), hsl(215 83% 52%) or a name like teal.`, "error");
    return;
  }
  setStatus($("#status"), "");
  if (bg.a < 1) bg.a = 1; // a background is shown over white; contrast is measured on the solid colour
  $("#fg-pick").value = toHex(fg);
  $("#bg-pick").value = toHex(bg);
  $("#formats").replaceChildren(el("table", { class: "kv" }, el("tbody", {}, ...formats(fg).map(([name, value]) =>
    el("tr", {}, el("th", { scope: "row" }, name), el("td", {}, el("div", { class: "case-row" }, el("span", { class: "mono" }, value), copyButton(() => value))))))));
  $("#scale").replaceChildren(...scale(fg).map((c, i) => swatch(c, i === 4 ? "This color" : i < 4 ? "Tint" : "Shade")));

  const sample = $("#sample");
  sample.style.color = `rgba(${fg.r}, ${fg.g}, ${fg.b}, ${fg.a})`;
  sample.style.backgroundColor = toHex(bg);
  const ratio = contrast(fg, bg);
  $("#ratio").textContent = `Contrast ${ratio.toFixed(2)} : 1`;
  $("#wcag").replaceChildren(el("table", { class: "data" },
    el("thead", {}, el("tr", {}, el("th", {}, "Use"), el("th", {}, "Needs"), el("th", {}, "Result"))),
    el("tbody", {}, ...WCAG.map(([use, needs]) => el("tr", {}, el("td", {}, use), el("td", {}, `${needs} : 1`),
      el("td", {}, el("span", { class: `badge ${ratio >= needs ? "ok" : "error"}` }, ratio >= needs ? "✓ Pass" : "✕ Fail")))))));
  const better = ratio < 4.5 ? readableVariant(fg, bg, 4.5) : null;
  $("#suggest").replaceChildren(...(better ? ["Nearest color with the same hue that passes AA for normal text: ", swatch(better), " ",
    el("code", {}, toHex(better)), ` (${contrast(better, bg).toFixed(2)} : 1)`] : []));
}

for (const id of ["#fg", "#bg"]) $(id).addEventListener("input", update);
$("#fg-pick").addEventListener("input", () => { $("#fg").value = $("#fg-pick").value; update(); });
$("#bg-pick").addEventListener("input", () => { $("#bg").value = $("#bg-pick").value; update(); });
$("#swap").addEventListener("click", () => {
  [$("#fg").value, $("#bg").value] = [$("#bg").value, $("#fg").value];
  update();
});
const handoff = takeHandoff("color"); // from "Paste anything" on the home page
if (handoff) $("#fg").value = handoff.text.trim();
update();
