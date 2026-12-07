import { $, el, setStatus } from "../ui.js";
import { diffLines, summarize } from "../lib/diff.js";

const MAX_SHOWN = 5000;
const SIGN = { add: "+", del: "-", equal: " " };

function compare() {
  const diff = diffLines($("#left").value, $("#right").value, { ignoreWhitespace: $("#ignore-ws").checked });
  const { added, removed, unchanged } = summarize(diff);
  const result = $("#result");
  result.replaceChildren();
  if (!added && !removed) {
    setStatus($("#status"), diff.length ? "✓ The texts are identical" : "Paste text on both sides", diff.length ? "ok" : "");
    return;
  }
  setStatus($("#status"), `${added} line${added === 1 ? "" : "s"} added, ${removed} removed, ${unchanged} unchanged`);
  const shown = $("#only-changes").checked ? diff.filter((d) => d.type !== "equal") : diff;
  const box = el("div", { class: "diff", role: "region", "aria-label": "Differences" },
    ...shown.slice(0, MAX_SHOWN).map((d) =>
      el("div", { class: d.type === "equal" ? "" : d.type },
        el("span", { class: "ln" }, d.aLine ?? ""), el("span", { class: "ln" }, d.bLine ?? ""),
        `${SIGN[d.type]} ${d.text}`)));
  result.append(box);
  if (shown.length > MAX_SHOWN) result.append(el("p", { class: "hint" }, `Showing the first ${MAX_SHOWN} of ${shown.length} lines.`));
}

$("#compare").addEventListener("click", compare);
$("#swap").addEventListener("click", () => {
  [$("#left").value, $("#right").value] = [$("#right").value, $("#left").value];
  compare();
});
for (const id of ["#ignore-ws", "#only-changes"]) $(id).addEventListener("change", compare);
