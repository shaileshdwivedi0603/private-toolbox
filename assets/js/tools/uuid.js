import { $, el, setStatus, kvTable, copyButton, download, takeHandoff } from "../ui.js";
import { uuidv4, uuidv7, ulid, inspectId } from "../lib/ids.js";

const MAKERS = { v4: () => uuidv4(), v7: () => uuidv7(), ulid: () => ulid() };
let kind = "v4";

function generate() {
  const count = Math.min(1000, Math.max(1, Number($("#count").value) || 1));
  $("#count").value = count;
  let ids = Array.from({ length: count }, MAKERS[kind]);
  if (kind !== "ulid") {
    if ($("#nohyphen").checked) ids = ids.map((id) => id.replace(/-/g, ""));
    if ($("#upper").checked) ids = ids.map((id) => id.toUpperCase());
  }
  $("#output").value = ids.join("\n");
}

document.querySelectorAll("#kind button").forEach((b) => b.addEventListener("click", () => {
  kind = b.dataset.kind;
  document.querySelectorAll("#kind button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  $("#format-options").hidden = kind === "ulid"; // ULIDs are always upper case, without hyphens
  generate();
}));
for (const id of ["#count", "#upper", "#nohyphen"]) $(id).addEventListener("change", generate);
$("#generate").addEventListener("click", generate);
$("#output-actions").append(copyButton(() => $("#output").value),
  (() => {
    const b = el("button", { type: "button", class: "copy" }, "Download .txt");
    b.addEventListener("click", () => download(new Blob([`${$("#output").value}\n`], { type: "text/plain" }), `${kind === "ulid" ? "ulids" : "uuids"}.txt`));
    return b;
  })());

function inspect() {
  const text = $("#inspect").value;
  if (!text.trim()) { setStatus($("#inspect-status"), ""); $("#inspect-result").replaceChildren(); return; }
  try {
    const r = inspectId(text);
    setStatus($("#inspect-status"), `A valid ${r.kind}`, "ok");
    const rows = [["Type", r.kind], ["Written as", r.normalized, true]];
    if (r.version) rows.push(["Version", r.version]);
    if (r.variant) rows.push(["Variant", r.variant]);
    if (r.time) {
      rows.push(["Created (UTC)", Number.isNaN(r.time.getTime()) ? "not a valid time" : r.time.toISOString(), true]);
      if (!Number.isNaN(r.time.getTime())) rows.push(["Created (your time)", r.time.toLocaleString()]);
    }
    $("#inspect-result").replaceChildren(kvTable(rows));
  } catch (e) {
    setStatus($("#inspect-status"), e.message, "error");
    $("#inspect-result").replaceChildren();
  }
}
$("#inspect").addEventListener("input", inspect);
const handoff = takeHandoff("uuid"); // from "Paste anything" on the home page
if (handoff) $("#inspect").value = handoff.text.trim();
generate();
inspect();
