import { $, el, setStatus, kvTable, copyButton, takeHandoff } from "../ui.js";
import { parseTimestamp, relative, inZone } from "../lib/time.js";

const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
const zones = [...new Set([local, "UTC", "America/New_York", "America/Chicago", "America/Los_Angeles",
  "Europe/London", "Europe/Berlin", "Asia/Kolkata", "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney"])];
const allZones = Intl.supportedValuesOf ? Intl.supportedValuesOf("timeZone") : zones;
$("#zones").append(...allZones.map((z) => el("option", { value: z })));

const withCopy = (text) => el("span", {}, el("span", { class: "mono" }, text), " ", copyButton(() => text));

function update() {
  const text = $("#input").value;
  if (!text.trim()) {
    setStatus($("#status"), "");
    $("#formats").replaceChildren();
    $("#zone-table").replaceChildren();
    return;
  }
  try {
    const { date, unit } = parseTimestamp(text);
    if (Number.isNaN(date.getTime())) throw new Error("That date is out of range");
    const ms = date.getTime();
    setStatus($("#status"), `Read as ${unit}`, "ok");
    $("#formats").replaceChildren(kvTable([
      ["Unix seconds", withCopy(String(Math.floor(ms / 1000)))],
      ["Unix milliseconds", withCopy(String(ms))],
      ["ISO 8601 (UTC)", withCopy(date.toISOString())],
      [`Your time (${local})`, withCopy(inZone(date, local))],
      ["Relative", relative(date)],
      ["Day of week", date.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }) + " (UTC)"],
    ]));
    $("#zone-table").replaceChildren(el("table", { class: "data" },
      el("thead", {}, el("tr", {}, el("th", {}, "Time zone"), el("th", {}, "Date and time"), el("th", {}, ""))),
      el("tbody", {}, ...zones.map((z) => {
        const remove = el("button", { type: "button", class: "copy", "aria-label": `Remove ${z}` }, "✕");
        remove.addEventListener("click", () => { zones.splice(zones.indexOf(z), 1); update(); });
        return el("tr", {}, el("td", {}, z), el("td", { class: "mono" }, inZone(date, z)), el("td", {}, remove));
      }))));
  } catch (e) {
    setStatus($("#status"), e.message, "error");
    $("#formats").replaceChildren();
    $("#zone-table").replaceChildren();
  }
}

$("#add-zone").addEventListener("click", () => {
  const z = $("#zone").value.trim();
  try {
    new Intl.DateTimeFormat("en", { timeZone: z }); // throws for unknown zones
    if (!zones.includes(z)) zones.push(z);
    $("#zone").value = "";
    update();
  } catch (e) {
    setStatus($("#status"), `"${z}" isn't a known time zone. Pick one from the list.`, "error");
  }
});
$("#input").addEventListener("input", update);
$("#now").addEventListener("click", () => { $("#input").value = String(Math.floor(Date.now() / 1000)); update(); });

const tick = () => { $("#clock").textContent = String(Math.floor(Date.now() / 1000)); };
tick();
setInterval(tick, 1000);
const handoff = takeHandoff("timestamp"); // from "Paste anything" on the home page
$("#input").value = handoff ? handoff.text.trim() : String(Math.floor(Date.now() / 1000));
update();
