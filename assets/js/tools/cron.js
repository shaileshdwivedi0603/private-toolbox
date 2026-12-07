import { $, el, setStatus, copyButton, takeHandoff } from "../ui.js";
import { describeCron, nextRuns } from "../lib/cron.js";
import { relative } from "../lib/time.js";

const PRESETS = [
  ["Every minute", "* * * * *"],
  ["Every 5 minutes", "*/5 * * * *"],
  ["Every hour", "0 * * * *"],
  ["Every day at midnight", "0 0 * * *"],
  ["Weekdays at 09:00", "0 9 * * 1-5"],
  ["Every Sunday at 03:00", "0 3 * * 0"],
  ["1st of every month", "0 0 1 * *"],
  ["Every quarter", "0 0 1 */3 *"],
];
const FIELDS = [
  ["Minute", "0-59"], ["Hour", "0-23"], ["Day of month", "1-31"], ["Month", "1-12 or JAN-DEC"], ["Day of week", "0-6 or SUN-SAT"],
];

const expr = $("#expr");
let utc = false;

// One small input per field, kept in sync with the full expression
const parts = FIELDS.map(([name, range], i) => {
  const input = el("input", { type: "text", spellcheck: "false", "aria-label": name, class: "mono" });
  input.addEventListener("input", () => {
    const fields = expr.value.trim().split(/\s+/);
    while (fields.length < 5) fields.push("*");
    fields[i] = input.value.trim() || "*";
    expr.value = fields.slice(0, 5).join(" ");
    update(false);
  });
  $("#builder").append(el("div", { class: "card" }, el("strong", {}, name), el("span", {}, range), input));
  return input;
});

for (const [label, value] of PRESETS) {
  const b = el("button", { type: "button" }, label);
  b.addEventListener("click", () => { expr.value = value; update(); });
  $("#presets").append(b);
}

const fmt = (d) => utc
  ? d.toISOString().replace("T", " ").slice(0, 16) + " UTC"
  : d.toLocaleString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

function update(syncFields = true) {
  const text = expr.value;
  const runsBox = $("#runs");
  try {
    $("#description").textContent = describeCron(text);
    const runs = nextRuns(text, new Date(), 10, { utc });
    setStatus($("#status"), runs.length ? "" : "This schedule never runs (for example, February 30th doesn't exist).", runs.length ? "" : "warn");
    runsBox.replaceChildren(el("table", { class: "data" },
      el("thead", {}, el("tr", {}, el("th", {}, "#"), el("th", {}, utc ? "Time (UTC)" : "Time (your local time)"), el("th", {}, "From now"))),
      el("tbody", {}, ...runs.map((r, i) => el("tr", {}, el("td", {}, i + 1), el("td", { class: "mono" }, fmt(r)), el("td", {}, relative(r)))))));
    if (syncFields) {
      const fields = text.trim().startsWith("@") ? [] : text.trim().split(/\s+/);
      parts.forEach((p, i) => { p.value = fields[i] ?? ""; });
    }
  } catch (e) {
    $("#description").textContent = "";
    setStatus($("#status"), e.message, "error");
    runsBox.replaceChildren();
  }
}

function setZone(isUtc) {
  utc = isUtc;
  $("#tz-local").setAttribute("aria-pressed", String(!utc));
  $("#tz-utc").setAttribute("aria-pressed", String(utc));
  update(false);
}
$("#tz-local").addEventListener("click", () => setZone(false));
$("#tz-utc").addEventListener("click", () => setZone(true));
expr.addEventListener("input", () => update());
expr.after(el("div", { class: "row" }, copyButton(() => expr.value.trim(), "Copy expression")));
const handoff = takeHandoff("cron"); // from "Paste anything" on the home page
if (handoff) expr.value = handoff.text.trim();
update();
