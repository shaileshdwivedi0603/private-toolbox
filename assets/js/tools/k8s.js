import { $, el, setStatus, debounce, takeHandoff } from "../ui.js";
import { checkManifests } from "../lib/k8s.js";

const yaml = window.jsyaml; // loaded from assets/vendor/js-yaml.min.js

const EXAMPLE = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 2
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: nginx:latest
          ports:
            - containerPort: 80
          env:
            - name: DB_PASSWORD
              value: hunter2
---
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: wbe
  ports:
    - port: 80
      targetPort: 80
---
apiVersion: networking.k8s.io/v1beta1
kind: Ingress
metadata:
  name: web
`;

const LEVELS = { error: ["✕ Error", "error"], warn: ["⚠ Warning", "warn"], info: ["ℹ Suggestion", ""] };

function check() {
  const text = $("#input").value;
  if (!text.trim()) { setStatus($("#status"), ""); $("#result").replaceChildren(); return; }
  const showInfo = $("#show-info").checked;
  const { documents, counts } = checkManifests(text, yaml);
  setStatus($("#status"), `${documents.length} document${documents.length === 1 ? "" : "s"}: ${counts.error} error${counts.error === 1 ? "" : "s"}, ${counts.warn} warning${counts.warn === 1 ? "" : "s"}, ${counts.info} suggestion${counts.info === 1 ? "" : "s"}.`,
    counts.error ? "error" : counts.warn ? "warn" : "ok");
  $("#result").replaceChildren(...documents.map((d) => {
    const shown = d.findings.filter((f) => showInfo || f.level !== "info");
    return el("section", { class: "doc" },
      el("h3", {}, d.kind ? `${d.kind} ${d.name}` : `Document ${d.index}`, el("span", { class: "hint" }, ` · document ${d.index}, line ${d.line}`)),
      shown.length ? el("ul", { class: "findings" }, ...shown.map((f) => el("li", {},
        el("span", { class: `badge ${LEVELS[f.level][1]}` }, LEVELS[f.level][0]), " ",
        f.path ? el("code", {}, f.path) : null, f.path ? " " : null, f.message)))
        : el("p", { class: "status ok" }, d.findings.length ? "✓ No errors or warnings" : "✓ No problems found"));
  }));
}

$("#input").addEventListener("input", debounce(check, 200));
$("#show-info").addEventListener("change", check);
$("#example").addEventListener("click", () => { $("#input").value = EXAMPLE; check(); });
const handoff = takeHandoff("k8s"); // from "Paste anything" on the home page
if (handoff) $("#input").value = handoff.text;
check();
