// Reading timestamps in any common form, and describing them.

// Unix timestamps of different precisions, told apart by size.
// (Seconds stay below 1e11 until the year 5138.)
export function parseTimestamp(input) {
  const text = String(input).trim();
  if (!text) throw new Error("Enter a timestamp or a date");
  if (/^-?\d+(\.\d+)?$/.test(text)) {
    const n = Number(text);
    const abs = Math.abs(n);
    if (abs < 1e11) return { date: new Date(n * 1000), unit: "seconds" };
    if (abs < 1e14) return { date: new Date(n), unit: "milliseconds" };
    if (abs < 1e17) return { date: new Date(n / 1000), unit: "microseconds" };
    return { date: new Date(n / 1e6), unit: "nanoseconds" };
  }
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) throw new Error(`Couldn't read "${text}" as a date. Try 2026-12-07T14:30:00Z or a Unix timestamp`);
  return { date, unit: "date text" };
}

export function relative(date, now = new Date()) {
  const diff = (date.getTime() - now.getTime()) / 1000;
  const abs = Math.abs(diff);
  const units = [["year", 31_536_000], ["month", 2_592_000], ["day", 86_400], ["hour", 3600], ["minute", 60], ["second", 1]];
  for (const [unit, size] of units) {
    if (abs >= size || unit === "second") {
      const value = Math.round(diff / size);
      return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(value, unit);
    }
  }
  return "";
}

// "2026-12-07 14:30:00" in the given IANA time zone, plus its UTC offset
export function inZone(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZoneName: "shortOffset",
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value;
  // browsers write the offset as "GMT+5:30", and UTC itself as "GMT" or "GMT+0"
  const offset = get("timeZoneName").replace(/^GMT/, "UTC").replace(/^UTC\+0$/, "UTC");
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")} ${offset}`;
}
