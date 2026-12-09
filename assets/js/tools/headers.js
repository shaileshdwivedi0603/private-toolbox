import { $, el, setStatus, debounce, takeHandoff } from "../ui.js";
import { checkHeaders, suggestedHeaders } from "../lib/headers.js";

const EXAMPLE = `HTTP/2 200
content-type: text/html; charset=utf-8
server: nginx/1.18.0
x-powered-by: Express
strict-transport-security: max-age=86400
content-security-policy: default-src 'self'; script-src 'self' 'unsafe-inline'
x-xss-protection: 1; mode=block
set-cookie: session=abc123; Path=/; HttpOnly
`;

const LEVELS = {
  good: ["✓ Good", "ok"], warn: ["⚠ Improve", "warn"], bad: ["✕ Fix", "error"], info: ["ℹ Note", ""],
};
const ORDER = { bad: 0, warn: 1, info: 2, good: 3 };
let fixes = [];
let format = "plain";

function renderFixes() {
  const lines = fixes.map((line) => {
    const i = line.indexOf(":");
    const name = line.slice(0, i), value = line.slice(i + 1).trim();
    if (format === "nginx") return `add_header ${name} "${value}" always;`;
    if (format === "apache") return `Header always set ${name} "${value}"`;
    return line;
  });
  $("#fix-text").value = lines.join("\n");
}

function check() {
  const text = $("#input").value;
  if (!text.trim()) {
    setStatus($("#status"), "");
    $("#report").hidden = $("#fixes").hidden = true;
    return;
  }
  try {
    const r = checkHeaders(text);
    setStatus($("#status"), `Read ${r.headers.length} headers${r.status ? ` from “${r.status}”` : ""}${r.redirects > 0 ? `, after ${r.redirects} redirect${r.redirects > 1 ? "s" : ""} (only the final response is checked)` : ""}.`);
    $("#grade").textContent = r.grade;
    $("#grade").className = `grade grade-${r.grade[0].toLowerCase()}`;
    $("#score").textContent = `${r.score} / 100`;
    const n = (lvl) => r.findings.filter((f) => f.level === lvl).length;
    $("#summary").textContent = `${n("bad")} to fix, ${n("warn")} to improve, ${n("good")} good.`;
    const sorted = [...r.findings].sort((a, b) => ORDER[a.level] - ORDER[b.level]);
    $("#findings").replaceChildren(el("table", { class: "data" },
      el("thead", {}, el("tr", {}, el("th", {}, "Result"), el("th", {}, "Header"), el("th", {}, "Details"))),
      el("tbody", {}, ...sorted.map((f) => el("tr", {},
        el("td", {}, el("span", { class: `badge ${LEVELS[f.level][1]}` }, LEVELS[f.level][0])),
        el("td", {}, el("strong", {}, f.header)),
        el("td", {}, f.message))))));
    $("#report").hidden = false;
    fixes = suggestedHeaders(r.findings);
    $("#fixes").hidden = !fixes.length;
    renderFixes();
  } catch (e) {
    setStatus($("#status"), e.message, "error");
    $("#report").hidden = $("#fixes").hidden = true;
  }
}

document.querySelectorAll("#fix-format button").forEach((b) => b.addEventListener("click", () => {
  format = b.dataset.format;
  document.querySelectorAll("#fix-format button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  renderFixes();
}));
$("#input").addEventListener("input", debounce(check, 150));
$("#check").addEventListener("click", check);
$("#example").addEventListener("click", () => { $("#input").value = EXAMPLE; check(); });
const handoff = takeHandoff("headers"); // from "Paste anything" on the home page
if (handoff) $("#input").value = handoff.text;
check();
