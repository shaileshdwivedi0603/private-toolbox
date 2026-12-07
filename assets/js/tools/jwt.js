import { $, el, setStatus, kvTable, copyButton, takeHandoff } from "../ui.js";
import { decodeJwt } from "../lib/jwt.js";
import { relative } from "../lib/time.js";

const CLAIM_NAMES = {
  iss: "Issuer", sub: "Subject", aud: "Audience", exp: "Expires", nbf: "Not valid before",
  iat: "Issued at", jti: "Token ID", scope: "Scope",
};

function jsonPanel(title, value) {
  const text = JSON.stringify(value, null, 2);
  return el("div", { class: "panel" },
    el("div", { class: "row" }, el("h2", {}, title), copyButton(() => text)),
    el("pre", { class: "out" }, text));
}

function update() {
  const result = $("#result");
  if (!$("#token").value.trim()) {
    setStatus($("#status"), "");
    result.replaceChildren();
    return;
  }
  try {
    const t = decodeJwt($("#token").value);
    const notes = [];
    if (t.expired === true) notes.push(`expired ${relative(t.times.exp)}`);
    else if (t.expired === false) notes.push(`valid until ${t.times.exp.toLocaleString()} (${relative(t.times.exp)})`);
    else notes.push("no expiry (exp) claim");
    if (t.notYetValid) notes.push("not valid yet");
    if (t.unsigned) notes.push("UNSIGNED (alg: none)");
    setStatus($("#status"), `Decoded. Token ${notes.join(", ")}`, t.expired || t.notYetValid || t.unsigned ? "warn" : "ok");

    const claims = Object.entries(t.payload).filter(([k]) => CLAIM_NAMES[k]).map(([k, v]) => {
      if (t.times[k]) return [`${CLAIM_NAMES[k]} (${k})`, `${t.times[k].toLocaleString()}  ·  ${relative(t.times[k])}`];
      return [`${CLAIM_NAMES[k]} (${k})`, Array.isArray(v) ? v.join(", ") : String(v), true];
    });
    result.replaceChildren(
      claims.length ? el("div", { class: "panel" }, el("h2", {}, "Registered claims"), kvTable(claims)) : "",
      jsonPanel(`Header · algorithm ${t.header.alg ?? "?"}`, t.header),
      jsonPanel("Payload", t.payload));
  } catch (e) {
    setStatus($("#status"), e.message, "error");
    result.replaceChildren();
  }
}

$("#token").addEventListener("input", update);

const handoff = takeHandoff("jwt"); // from "Paste anything" on the home page
if (handoff) { $("#token").value = handoff.text; update(); }
