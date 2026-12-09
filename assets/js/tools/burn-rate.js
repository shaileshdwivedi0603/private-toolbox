import { $, el, setStatus, kvTable, copyButton } from "../ui.js";
import { checkTarget, burnRate, parseErrorRate, alertThresholds, prometheusRules, promDuration, formatDuration } from "../lib/slo.js";

const DAY = 86_400;

function update() {
  let target, windowSeconds;
  try {
    target = checkTarget($("#target").value.replace("%", ""));
    windowSeconds = Number($("#window").value) * DAY;
  } catch (e) {
    setStatus($("#status"), e.message, "error");
    for (const id of ["#burn", "#result", "#thresholds"]) $(id).replaceChildren();
    $("#rules").value = "";
    return;
  }
  const policies = alertThresholds(target, windowSeconds);
  $("#thresholds").replaceChildren(el("table", { class: "data" },
    el("thead", {}, el("tr", {}, ...["Action", "Budget used", "Long window", "Short window", "Burn rate", "Error rate above"].map((h) => el("th", {}, h)))),
    el("tbody", {}, ...policies.map((p) => el("tr", {},
      el("td", {}, p.severity === "page" ? "Page someone" : "Open a ticket"),
      el("td", {}, `${p.budgetPercent}%`),
      el("td", { class: "mono" }, promDuration(p.long)), el("td", { class: "mono" }, promDuration(p.short)),
      el("td", { class: "mono" }, `${Number(p.burn.toPrecision(4))}×`),
      el("td", { class: "mono" }, `${Number(p.errorRatePercent.toPrecision(4))}%`))))));
  const name = $("#name").value.trim().replace(/[^A-Za-z0-9_]/g, "_") || "slo";
  $("#rules").value = prometheusRules(target, windowSeconds, $("#errors").value.trim() || "errors_total", $("#total").value.trim() || "requests_total", name);

  try {
    const rate = parseErrorRate($("#rate").value);
    const used = Number($("#used").value || 0);
    if (!Number.isFinite(used) || used < 0 || used > 100) throw new Error("Budget already used must be from 0 to 100%");
    const burn = burnRate(target, rate);
    const days = windowSeconds / DAY;
    $("#burn").textContent = `Burn rate ${Number(burn.toPrecision(3))}×`;
    const lasts = burn > 0 ? windowSeconds / burn : Infinity;
    const left = burn > 0 ? ((100 - used) / 100) * windowSeconds / burn : Infinity;
    const [level, message] = burn >= policies[0].burn ? ["error", `Fast burn: page someone now. ${policies[0].budgetPercent}% of the budget goes in under ${promDuration(policies[0].long)}.`]
      : burn >= policies[1].burn ? ["error", `Fast burn: page someone. ${policies[1].budgetPercent}% of the budget goes in under ${promDuration(policies[1].long)}.`]
        : burn >= policies[2].burn ? ["warn", "Slow burn: open a ticket. At this rate the budget runs out before the window ends."]
          : ["ok", "Within budget: at this rate the budget lasts longer than the window."];
    setStatus($("#status"), message, level);
    $("#result").replaceChildren(kvTable([
      ["Errors allowed by the SLO", `${Number((100 - target).toPrecision(4))}% of requests`],
      ["Current error rate", `${Number(rate.toPrecision(4))}%`],
      ["A full budget would last", burn > 0 ? formatDuration(lasts) : "for ever (no errors)"],
      [`Time left (with ${used}% already used)`, burn > 0 ? formatDuration(left) : "for ever (no errors)"],
      [`A whole ${days}-day window at this rate uses`, `${Number((burn * 100).toPrecision(4))}% of the budget`],
    ]));
  } catch (e) {
    setStatus($("#status"), e.message, "error");
    $("#burn").textContent = "";
    $("#result").replaceChildren();
  }
}

for (const id of ["#target", "#rate", "#used", "#errors", "#total", "#name"]) $(id).addEventListener("input", update);
$("#window").addEventListener("change", update);
$("#rules-actions").append(copyButton(() => $("#rules").value));
update();
