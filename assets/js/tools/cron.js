import { $, el, setStatus, copyButton, takeHandoff } from "../ui.js";
import { DIALECTS, describeCron, nextRuns, convertCron, cronNotes, parseCron } from "../lib/cron.js";
import { relative } from "../lib/time.js";

// Presets are written for Unix and converted to the chosen format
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
const RANGES = {
  second: "0-59", minute: "0-59", hour: "0-23", month: "1-12 or JAN-DEC",
};
const DIALECT_RANGES = {
  unix: { dom: "1-31", dow: "0-6 or SUN-SAT (7 = Sunday too)" },
  k8s: { dom: "1-31 or ?", dow: "0-6 or SUN-SAT, or ?" },
  github: { dom: "1-31", dow: "0-6 or SUN-SAT" },
  aws: { dom: "1-31, ?, L or 15W", dow: "1-7 (1 = SUN) or SUN-SAT, ?, 6L or 2#1", year: "1970-2199 or *" },
  quartz: { dom: "1-31, ?, L, LW or 15W", dow: "1-7 (1 = SUN) or SUN-SAT, ?, 6L or 2#1", year: "optional, 1970-2099" },
};
const HINTS = {
  unix: "",
  k8s: "Kubernetes also accepts ? for “any” in the day fields.",
  github: "GitHub doesn't accept @daily-style shortcuts; write the 5 fields.",
  aws: "Put ? in one of the two day fields. L is the last day (or 6L, the last Friday), 15W the weekday nearest the 15th, 2#1 the first Monday. You can paste with or without cron( ).",
  quartz: "Put ? in one of the two day fields. L is the last day (or 6L, the last Friday), LW the last weekday, 15W the weekday nearest the 15th, 2#1 the first Monday.",
};

const expr = $("#expr");
let dialect = "unix";
let utc = false;
let parts = [];

// Splits the expression into its fields (without quotes or AWS's cron( ))
function fieldsOf(text) {
  let t = text.trim().replace(/^(['"])(.*)\1$/, "$2").trim();
  if (dialect === "aws") t = t.replace(/^cron\((.*)\)$/i, "$1").trim();
  return t ? t.split(/\s+/) : [];
}
const joinFields = (fields) => (dialect === "aws" ? `cron(${fields.join(" ")})` : fields.join(" "));

function buildFields() {
  const d = DIALECTS[dialect];
  parts = d.fields.map((field, i) => {
    const input = el("input", { type: "text", spellcheck: "false", "aria-label": field.label, class: "mono" });
    input.addEventListener("input", () => {
      const fields = fieldsOf(expr.value);
      const defaults = d.fields.map((f) => (f.key === "dow" && d.oneDay ? "?" : f.key === "second" ? "0" : "*"));
      while (fields.length < d.fields.length) fields.push(defaults[fields.length]);
      fields[i] = input.value.trim() || defaults[i];
      if (d.optionalYear && fields[fields.length - 1] === "*") fields.pop();
      expr.value = joinFields(fields.slice(0, d.fields.length));
      update(false);
    });
    const range = RANGES[field.key] || DIALECT_RANGES[dialect][field.key];
    $("#builder").append(el("div", { class: "card" }, el("strong", {}, field.label), el("span", {}, range), input));
    return input;
  });
}

function renderPresets() {
  $("#presets").replaceChildren(...PRESETS.map(([label, value]) => {
    const b = el("button", { type: "button" }, label);
    b.addEventListener("click", () => { expr.value = convertCron(value, "unix", dialect); update(); });
    return b;
  }));
}

const fmt = (d) => {
  const seconds = DIALECTS[dialect].fields[0].key === "second";
  if (utc) return d.toISOString().replace("T", " ").slice(0, seconds ? 19 : 16) + " UTC";
  return d.toLocaleString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit", second: seconds ? "2-digit" : undefined });
};

function renderConversions(text) {
  const rows = Object.entries(DIALECTS).filter(([key]) => key !== dialect).map(([key, d]) => {
    let cell;
    try {
      const converted = convertCron(text, dialect, key);
      cell = el("td", {}, el("code", {}, converted), " ", copyButton(() => converted));
    } catch (e) {
      cell = el("td", { class: "hint" }, e.message);
    }
    return el("tr", {}, el("th", { scope: "row" }, d.name), cell);
  });
  $("#convert").replaceChildren(el("table", { class: "kv" }, el("tbody", {}, ...rows)));
}

function update(syncFields = true) {
  const text = expr.value;
  const runsBox = $("#runs");
  try {
    $("#description").textContent = describeCron(text, dialect);
    const notes = cronNotes(text, dialect);
    $("#notes").replaceChildren(...notes.map((n) => el("li", {}, n)));
    // GitHub and AWS read the schedule in UTC; the others in their own zone, shown here as local or UTC
    const runs = nextRuns(text, new Date(), 10, { utc: utc || !!DIALECTS[dialect].utc, dialect });
    const isRate = !!parseCron(text, dialect).rate;
    setStatus($("#status"), runs.length || isRate ? "" : "This schedule never runs (for example, February 30th doesn't exist).", runs.length || isRate ? "" : "warn");
    runsBox.replaceChildren(isRate ? el("p", { class: "hint" }, "No fixed run times to list for a rate() schedule.") : el("table", { class: "data" },
      el("thead", {}, el("tr", {}, el("th", {}, "#"), el("th", {}, utc ? "Time (UTC)" : "Time (your local time)"), el("th", {}, "From now"))),
      el("tbody", {}, ...runs.map((r, i) => el("tr", {}, el("td", {}, i + 1), el("td", { class: "mono" }, fmt(r)), el("td", {}, relative(r)))))));
    renderConversions(text);
    if (syncFields) {
      const fields = text.trim().startsWith("@") || isRate ? [] : fieldsOf(text);
      parts.forEach((p, i) => { p.value = fields[i] ?? ""; });
    }
  } catch (e) {
    $("#description").textContent = "";
    $("#notes").replaceChildren();
    setStatus($("#status"), e.message, "error");
    runsBox.replaceChildren();
    $("#convert").replaceChildren();
  }
}

function setDialect(next, convert = true) {
  if (convert && next !== dialect) {
    try { expr.value = convertCron(expr.value, dialect, next); } catch (e) { /* keep the text; the error shows below */ }
  }
  dialect = next;
  document.querySelectorAll("#dialect button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.dialect === dialect)));
  $("#builder").replaceChildren();
  buildFields();
  renderPresets();
  $("#dialect-hint").textContent = HINTS[dialect];
  $("#zone-note").hidden = !DIALECTS[dialect].utc;
  update();
}

for (const [key, d] of Object.entries(DIALECTS)) {
  const b = el("button", { type: "button", "data-dialect": key, "aria-pressed": "false" }, d.short);
  b.addEventListener("click", () => setDialect(key));
  $("#dialect").append(b);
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
setDialect(handoff?.options?.dialect && DIALECTS[handoff.options.dialect] ? handoff.options.dialect : "unix", false);
