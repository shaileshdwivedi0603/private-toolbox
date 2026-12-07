import { $, el, setStatus, debounce } from "../ui.js";

const TIMEOUT_MS = 1500;
const workerUrl = new URL("../workers/regex-worker.js", import.meta.url);
let worker = null;
let timer = null;
// Start a worker as soon as the page loads, so the tool still works if the
// connection drops later. Each search uses the spare and starts the next one.
let spare = new Worker(workerUrl);
function takeWorker() {
  const w = spare;
  spare = new Worker(workerUrl);
  return w;
}

function render(text, matches) {
  const out = $("#highlight");
  out.replaceChildren();
  let pos = 0;
  for (const m of matches) {
    if (m.text === "") continue; // zero-width matches have nothing to highlight
    out.append(text.slice(pos, m.index), el("mark", {}, m.text));
    pos = m.index + m.text.length;
  }
  out.append(text.slice(pos));

  const groupCount = Math.max(0, ...matches.map((m) => m.groups.length));
  const named = matches[0]?.named ? Object.keys(matches[0].named) : [];
  $("#groups").replaceChildren(matches.length ? el("table", { class: "data" },
    el("thead", {}, el("tr", {}, el("th", {}, "#"), el("th", {}, "Index"), el("th", {}, "Match"),
      ...Array.from({ length: groupCount }, (_, i) => el("th", {}, named[i] ? `${i + 1} (${named[i]})` : `Group ${i + 1}`)))),
    el("tbody", {}, ...matches.slice(0, 200).map((m, i) =>
      el("tr", {}, el("td", {}, i + 1), el("td", {}, m.index), el("td", { class: "mono" }, m.text),
        ...Array.from({ length: groupCount }, (_, g) => el("td", { class: "mono" }, m.groups[g] ?? "—")))))) : "");
}

function run() {
  const pattern = $("#pattern").value;
  const text = $("#text").value;
  const flags = [...document.querySelectorAll(".flag:checked")].map((f) => f.value).join("");
  if (worker) worker.terminate(); // a newer search replaces any one still running
  clearTimeout(timer);
  if (!pattern) {
    setStatus($("#status"), "");
    render(text, []);
    return;
  }
  worker = takeWorker();
  timer = setTimeout(() => {
    worker.terminate();
    worker = null;
    setStatus($("#status"), `Stopped after ${TIMEOUT_MS / 1000} s: this pattern is too slow on this text (likely catastrophic backtracking)`, "error");
  }, TIMEOUT_MS);
  worker.onmessage = ({ data }) => {
    clearTimeout(timer);
    if (data.error) {
      setStatus($("#status"), `Invalid pattern: ${data.error}`, "error");
      render(text, []);
      return;
    }
    const n = data.matches.length;
    setStatus($("#status"), n ? `${n}${data.truncated ? "+" : ""} match${n === 1 ? "" : "es"}` : "No matches", n ? "ok" : "warn");
    render(text, data.matches);
  };
  worker.postMessage({ pattern, flags, text });
}

const later = debounce(run, 150);
$("#pattern").addEventListener("input", later);
$("#text").addEventListener("input", later);
document.querySelectorAll(".flag").forEach((f) => f.addEventListener("change", run));
