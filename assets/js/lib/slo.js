// Availability targets, allowed downtime and error budgets.

const DAY = 86_400;
export const PERIODS = [
  ["Per day", DAY],
  ["Per week", 7 * DAY],
  ["Per 30 days", 30 * DAY],
  ["Per quarter (90 days)", 90 * DAY],
  ["Per year (365 days)", 365 * DAY],
];

export function checkTarget(percent) {
  const p = Number(percent);
  if (!Number.isFinite(p) || p <= 0 || p >= 100) throw new Error("The target must be between 0 and 100 (for example 99.9)");
  return p;
}

// 99.9% over 30 days -> 2,592 seconds (43m 12s)
export const allowedDowntime = (percent, seconds) => seconds * (1 - checkTarget(percent) / 100);

export const availabilityFor = (downtimeSeconds, periodSeconds) => 100 * (1 - downtimeSeconds / periodSeconds);

// What's left of the budget after `usedSeconds` of downtime in the window
export function errorBudget(percent, windowSeconds, usedSeconds) {
  const budget = allowedDowntime(percent, windowSeconds);
  const remaining = budget - usedSeconds;
  return {
    budget, used: usedSeconds, remaining,
    remainingPercent: budget > 0 ? (100 * remaining) / budget : 0,
    actualAvailability: availabilityFor(usedSeconds, windowSeconds),
    breached: remaining < 0,
  };
}

// 9372.6 -> "2h 36m 13s"; rounds to whole seconds, or shows ms below 1 s
export function formatDuration(seconds) {
  const negative = seconds < 0;
  let s = Math.abs(seconds);
  if (s > 0 && s < 1) return `${negative ? "-" : ""}${Math.round(s * 1000)} ms`;
  s = Math.round(s);
  const parts = [];
  for (const [unit, size] of [["d", DAY], ["h", 3600], ["m", 60], ["s", 1]]) {
    if (s >= size || (unit === "s" && parts.length === 0)) {
      parts.push(`${Math.floor(s / size)}${unit}`);
      s %= size;
    }
  }
  return (negative ? "-" : "") + parts.join(" ");
}

// "1h 30m", "90m", "45s", "2d 4h" or a plain number of minutes -> seconds
export function parseDuration(text) {
  const t = String(text).trim().toLowerCase();
  if (!t) return 0;
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t) * 60;
  const re = /(\d+(?:\.\d+)?)\s*(d|h|m|s)/g;
  const sizes = { d: DAY, h: 3600, m: 60, s: 1 };
  let total = 0, matched = "", match;
  while ((match = re.exec(t))) { total += Number(match[1]) * sizes[match[2]]; matched += match[0]; }
  if (matched.replace(/\s/g, "") !== t.replace(/\s/g, "")) throw new Error(`Couldn't read "${text}". Use a form like 1h 30m, 45m or 90s`);
  return total;
}
