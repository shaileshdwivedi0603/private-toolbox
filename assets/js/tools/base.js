import { $, setStatus, kvTable, takeHandoff } from "../ui.js";
import { parseNumber, toBase, group, twosComplement, asSigned, bitLength } from "../lib/base.js";

const FIELDS = [["#dec", 10], ["#hex", 16], ["#bin", 2], ["#oct", 8]];
let current = 255n;

function show(value, except) {
  current = value;
  for (const [id, base] of FIELDS) if (id !== except) $(id).value = toBase(value, base);
  const custom = Number($("#custom-base").value);
  if (except !== "#custom" && custom >= 2 && custom <= 36) $("#custom").value = toBase(value, custom);
  renderBits();
}

function renderBits() {
  const bits = Number($("#bits").value);
  const pattern = twosComplement(current, bits);
  if (pattern === null) {
    $("#bits-result").replaceChildren(kvTable([["Fits in", `no: ${current} needs more than ${bits} bits`], ["Bits needed", `${bitLength(current)}${current < 0n ? " (plus a sign bit)" : ""}`]]));
    return;
  }
  const bin = pattern.toString(2).padStart(bits, "0");
  const hex = pattern.toString(16).padStart(bits / 4, "0");
  $("#bits-result").replaceChildren(kvTable([
    ["Bit pattern", group(bin, 4), true],
    ["Hex", group(hex, 2), true],
    ["Read as unsigned", pattern.toString(), true],
    ["Read as signed (two's complement)", asSigned(pattern, bits).toString(), true],
    ["Bits needed", `${bitLength(current)}${current < 0n ? " (plus a sign bit)" : ""}`],
  ]));
}

function readFrom(id, base) {
  try {
    const value = parseNumber($(id).value, base);
    setStatus($("#status"), "");
    show(value, id);
  } catch (e) {
    setStatus($("#status"), e.message, "error");
  }
}

for (const [id, base] of FIELDS) $(id).addEventListener("input", () => readFrom(id, base));
$("#custom").addEventListener("input", () => {
  const base = Number($("#custom-base").value);
  if (base >= 2 && base <= 36) readFrom("#custom", base);
  else setStatus($("#status"), "The base must be from 2 to 36", "error");
});
$("#custom-base").addEventListener("input", () => {
  const base = Number($("#custom-base").value);
  if (base >= 2 && base <= 36) { setStatus($("#status"), ""); $("#custom").value = toBase(current, base); }
  else setStatus($("#status"), "The base must be from 2 to 36", "error");
});
$("#bits").addEventListener("change", renderBits);

const handoff = takeHandoff("base"); // from "Paste anything" on the home page
if (handoff) {
  const t = handoff.text.trim().toLowerCase();
  const id = t.startsWith("0x") ? "#hex" : t.startsWith("0b") ? "#bin" : t.startsWith("0o") ? "#oct" : "#dec";
  $(id).value = handoff.text.trim();
  readFrom(id, FIELDS.find((f) => f[0] === id)[1]);
} else {
  show(current);
}
