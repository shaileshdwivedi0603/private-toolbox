// What a scanned QR code contains: a link, Wi-Fi details, a contact, a phone
// number… Returns { kind, rows: [[label, value]], link?, warning? } for display.
// Nothing is opened or acted on automatically.

// WIFI:T:WPA;S:Home;P:secret;H:false;;  (with \ escaping ; , : and \)
function fields(body) {
  const out = {};
  let key = "", value = "", inValue = false;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === "\\" && i + 1 < body.length) { (inValue ? (value += body[++i]) : (key += body[++i])); continue; }
    if (!inValue && c === ":") { inValue = true; continue; }
    if (c === ";") { if (key) out[key.toUpperCase()] = value; key = ""; value = ""; inValue = false; continue; }
    if (inValue) value += c; else key += c;
  }
  if (key) out[key.toUpperCase()] = value;
  return out;
}

function vcard(text) {
  const rows = [];
  for (const raw of text.split(/\r?\n/)) {
    const m = /^([A-Z-]+)(?:;[^:]*)?:(.*)$/i.exec(raw.trim());
    if (!m) continue;
    const [key, value] = [m[1].toUpperCase(), m[2].replace(/\\,/g, ",").replace(/\\;/g, ";")];
    const label = { FN: "Name", TEL: "Phone", EMAIL: "Email", ORG: "Organisation", TITLE: "Job title", URL: "Website", ADR: "Address", NOTE: "Note" }[key];
    if (label && value.replace(/;/g, "").trim()) rows.push([label, value.replace(/;+/g, " ").trim()]);
  }
  return rows;
}

export function describeQr(text) {
  const t = String(text).trim();
  let m;
  if (/^https?:\/\//i.test(t)) {
    let host = "";
    try { host = new URL(t).hostname; } catch (e) { /* not a valid URL */ }
    return { kind: "Link", rows: [["Goes to", host || t], ["Full address", t]], link: host ? t : null,
      warning: host ? "Check the address before opening it: QR codes are a common way to hide a fake site." : null };
  }
  if (/^WIFI:/i.test(t)) {
    const f = fields(t.slice(5));
    const security = { WPA: "WPA/WPA2/WPA3", WEP: "WEP (old, weak)", NOPASS: "None (open network)", "": "None (open network)" }[(f.T || "").toUpperCase()] || f.T;
    return { kind: "Wi-Fi network", rows: [["Network name", f.S || ""], ["Password", f.P || "(none)"], ["Security", security], ...(f.H === "true" ? [["Hidden network", "Yes"]] : [])] };
  }
  if ((m = /^mailto:([^?]*)(\?.*)?$/i.exec(t))) {
    const q = new URLSearchParams((m[2] || "").slice(1));
    return { kind: "Email", rows: [["To", decodeURIComponent(m[1])], ...(q.get("subject") ? [["Subject", q.get("subject")]] : []), ...(q.get("body") ? [["Message", q.get("body")]] : [])] };
  }
  if ((m = /^MATMSG:(.*)$/i.exec(t))) {
    const f = fields(m[1]);
    return { kind: "Email", rows: [["To", f.TO || ""], ["Subject", f.SUB || ""], ["Message", f.BODY || ""]] };
  }
  if ((m = /^tel:(.+)$/i.exec(t))) return { kind: "Phone number", rows: [["Number", m[1]]] };
  if ((m = /^(?:smsto|sms):([^:?]*)[:?]?(?:body=)?(.*)$/i.exec(t))) return { kind: "Text message", rows: [["To", m[1]], ...(m[2] ? [["Message", decodeURIComponent(m[2])]] : [])] };
  if ((m = /^geo:(-?[\d.]+),(-?[\d.]+)/i.exec(t))) return { kind: "Location", rows: [["Latitude", m[1]], ["Longitude", m[2]]] };
  if (/^BEGIN:VCARD/i.test(t)) return { kind: "Contact (vCard)", rows: vcard(t) };
  if (/^MECARD:/i.test(t)) {
    const f = fields(t.slice(7));
    return { kind: "Contact", rows: [["Name", (f.N || "").replace(",", " ")], ["Phone", f.TEL || ""], ["Email", f.EMAIL || ""]].filter(([, v]) => v) };
  }
  if (/^BEGIN:VEVENT|^BEGIN:VCALENDAR/i.test(t)) {
    const get = (k) => (new RegExp(`^${k}[^:]*:(.*)$`, "mi").exec(t) || [])[1] || "";
    return { kind: "Calendar event", rows: [["Title", get("SUMMARY")], ["Starts", get("DTSTART")], ["Ends", get("DTEND")], ["Place", get("LOCATION")]].filter(([, v]) => v) };
  }
  if (/^otpauth:\/\//i.test(t)) {
    let label = "";
    try { label = decodeURIComponent(new URL(t).pathname.replace(/^\/\/?[^/]*\//, "")); } catch (e) { /* keep empty */ }
    return { kind: "Two-factor login secret", rows: [["Account", label]],
      warning: "This code holds a two-factor (2FA) secret. Anyone who sees it can make your login codes, so don't share a screenshot of it." };
  }
  return { kind: "Text", rows: [] };
}
