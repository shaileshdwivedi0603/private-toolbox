import { $, setStatus, kvTable, takeHandoff } from "../ui.js";
import { parseCidr, intToIp, toBinary, contains } from "../lib/cidr.js";

function update() {
  try {
    const r = parseCidr($("#input").value);
    setStatus($("#status"), r.hostBitsSet
      ? `Note: ${r.input} has host bits set; the network address is ${intToIp(r.network)}/${r.prefix}`
      : `✓ ${intToIp(r.network)}/${r.prefix}`, r.hostBitsSet ? "warn" : "ok");
    $("#result").replaceChildren(kvTable([
      ["Network address", `${intToIp(r.network)}/${r.prefix}`, true],
      ["Subnet mask", intToIp(r.mask), true],
      ["Wildcard (inverse) mask", intToIp(r.wildcard), true],
      ["Broadcast address", r.prefix >= 31 ? "none (/31 and /32 have no broadcast)" : intToIp(r.broadcast), true],
      ["Usable host range", r.prefix === 32 ? intToIp(r.firstHost) : `${intToIp(r.firstHost)} – ${intToIp(r.lastHost)}`, true],
      ["Usable hosts", r.usable.toLocaleString()],
      ["Total addresses", r.total.toLocaleString()],
      ["Address type", r.type],
      ["Mask in binary", toBinary(r.mask), true],
    ]));
  } catch (e) {
    setStatus($("#status"), e.message, "error");
    $("#result").replaceChildren();
  }
  check();
}

function check() {
  const ip = $("#check-ip").value.trim();
  if (!ip) { setStatus($("#check-status"), ""); return; }
  try {
    const inside = contains($("#input").value, ip);
    setStatus($("#check-status"), inside ? `✓ ${ip} is inside this block` : `✕ ${ip} is outside this block`, inside ? "ok" : "warn");
  } catch (e) {
    setStatus($("#check-status"), e.message, "error");
  }
}

$("#input").addEventListener("input", update);
$("#check-ip").addEventListener("input", check);
const handoff = takeHandoff("cidr"); // from "Paste anything" on the home page
if (handoff) $("#input").value = handoff.text.trim();
update();
