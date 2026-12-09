import { $, el, takeHandoff } from "../ui.js";
import { findStatus, findPorts, CLASSES } from "../lib/reference.js";

function update() {
  const q = $("#q").value;
  const codes = findStatus(q), ports = findPorts(q);
  $("#status-count").textContent = `(${codes.length})`;
  $("#port-count").textContent = `(${ports.length})`;
  $("#codes").replaceChildren(codes.length ? el("table", { class: "data" },
    el("thead", {}, el("tr", {}, el("th", {}, "Code"), el("th", {}, "Name"), el("th", {}, "Meaning"), el("th", {}, "Retry?"))),
    el("tbody", {}, ...codes.map((s) => el("tr", {},
      el("td", { class: "mono" }, el("span", { class: `badge ${s.code >= 500 ? "error" : s.code >= 400 ? "warn" : "ok"}`, title: CLASSES[String(s.code)[0]] }, s.code)),
      el("td", {}, el("strong", {}, s.name)), el("td", {}, s.meaning),
      el("td", {}, s.retry ? "Yes, with backoff" : "–")))))
    : el("p", { class: "empty" }, "No status code matches."));
  $("#ports").replaceChildren(ports.length ? el("table", { class: "data" },
    el("thead", {}, el("tr", {}, el("th", {}, "Port"), el("th", {}, "Protocol"), el("th", {}, "Service"))),
    el("tbody", {}, ...ports.map((p) => el("tr", {}, el("td", { class: "mono" }, p.port), el("td", {}, p.protocol), el("td", {}, p.service)))))
    : el("p", { class: "empty" }, "No port matches."));
}

$("#q").addEventListener("input", update);
const handoff = takeHandoff("http-ports"); // from "Paste anything" on the home page
if (handoff) $("#q").value = handoff.text.trim();
update();
