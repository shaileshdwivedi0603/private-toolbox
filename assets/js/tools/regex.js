import { $, el, setStatus, debounce } from "../ui.js";

const TIMEOUT_MS = 1500;
const workerUrl = new URL("../workers/regex-worker.js", import.meta.url);
let timer = null;
let current = 0; // id of the latest search; older replies are ignored
let busy = false;
// One worker, started as soon as the page loads (so the tool keeps working if
// the connection drops) and reused for every search. It's only replaced when a
// search has to be stopped, which is the only time its script is loaded again.
let worker = startWorker();

function startWorker() {
  const w = new Worker(workerUrl);
  w.onmessage = ({ data }) => {
    if (data.id !== current) return;
    busy = false;
    clearTimeout(timer);
    const text = $("#text").value;
    if (data.error) {
      setStatus($("#status"), `Invalid pattern: ${data.error}`, "error");
      render(text, []);
      return;
    }
    const n = data.matches.length;
    setStatus($("#status"), n ? `${n}${data.truncated ? "+" : ""} match${n === 1 ? "" : "es"}` : "No matches", n ? "ok" : "warn");
    render(text, data.matches);
  };
  return w;
}

function restartWorker() {
  worker.terminate();
  worker = startWorker();
  busy = false;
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
  clearTimeout(timer);
  current++;
  if (busy) restartWorker(); // the previous search is still running: stop it
  if (!pattern) {
    setStatus($("#status"), "");
    render(text, []);
    return;
  }
  busy = true;
  timer = setTimeout(() => {
    restartWorker();
    setStatus($("#status"), `Stopped after ${TIMEOUT_MS / 1000} s: this pattern is too slow on this text (likely catastrophic backtracking)`, "error");
  }, TIMEOUT_MS);
  worker.postMessage({ id: current, pattern, flags, text });
}

const later = debounce(run, 150);
$("#pattern").addEventListener("input", later);
$("#text").addEventListener("input", later);
document.querySelectorAll(".flag").forEach((f) => f.addEventListener("change", run));
