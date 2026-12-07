import { $, el, setStatus, kvTable, takeHandoff } from "../ui.js";
import { PERIODS, allowedDowntime, errorBudget, formatDuration, parseDuration, checkTarget } from "../lib/slo.js";

for (const t of ["99", "99.5", "99.9", "99.95", "99.99", "99.999"]) {
  const b = el("button", { type: "button" }, `${t}%`);
  b.addEventListener("click", () => { $("#target").value = t; update(); });
  $("#chips").append(b);
}

function update() {
  let target;
  try {
    target = checkTarget($("#target").value);
    setStatus($("#status"), "");
    $("#downtime").replaceChildren(el("table", { class: "data" },
      el("thead", {}, el("tr", {}, el("th", {}, "Period"), el("th", {}, "Allowed downtime"))),
      el("tbody", {}, ...PERIODS.map(([label, seconds]) =>
        el("tr", {}, el("td", {}, label), el("td", { class: "mono" }, formatDuration(allowedDowntime(target, seconds))))))));
  } catch (e) {
    setStatus($("#status"), e.message, "error");
    $("#downtime").replaceChildren();
    $("#budget").replaceChildren();
    return;
  }

  try {
    const windowSeconds = Number($("#window").value) * 86_400;
    const b = errorBudget(target, windowSeconds, parseDuration($("#used").value));
    const pct = Math.max(0, b.remainingPercent);
    setStatus($("#budget-status"), b.breached
      ? `✕ Budget exhausted: ${formatDuration(-b.remaining)} over. The ${target}% SLO is breached for this window.`
      : `${pct.toFixed(1)}% of the error budget left`, b.breached ? "error" : pct < 25 ? "warn" : "ok");
    $("#budget").replaceChildren(kvTable([
      ["Total budget for the window", formatDuration(b.budget)],
      ["Used", formatDuration(b.used)],
      ["Remaining", b.breached ? "0 (exhausted)" : formatDuration(b.remaining)],
      ["Availability so far", `${b.actualAvailability.toFixed(4)}%`],
    ]));
  } catch (e) {
    setStatus($("#budget-status"), e.message, "error");
    $("#budget").replaceChildren();
  }
}

for (const id of ["#target", "#used"]) $(id).addEventListener("input", update);
$("#window").addEventListener("change", update);
const handoff = takeHandoff("slo"); // from "Paste anything" on the home page
if (handoff) $("#target").value = handoff.text.replace("%", "").trim();
update();
