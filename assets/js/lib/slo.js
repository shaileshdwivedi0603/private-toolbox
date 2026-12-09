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

// ---------- burn rate ----------

// How fast errors are using the budget: 1 means the budget lasts exactly the
// whole window; 10 means it's gone in a tenth of it.
export const burnRate = (percent, errorRatePercent) => errorRatePercent / (100 - checkTarget(percent));

// "0.5%", "0.5" (a percentage) or "25/10000" (errors / requests) -> error rate in percent
export function parseErrorRate(text) {
  const t = String(text).trim().replace(/,/g, "");
  const ratio = /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(t);
  if (ratio) {
    if (Number(ratio[2]) === 0) throw new Error("The number of requests can't be 0");
    if (Number(ratio[1]) > Number(ratio[2])) throw new Error("There can't be more errors than requests");
    return (100 * Number(ratio[1])) / Number(ratio[2]);
  }
  const pct = /^(\d+(?:\.\d+)?)\s*%?$/.exec(t);
  if (!pct || Number(pct[1]) > 100) throw new Error('Enter the error rate as a percentage (0.5%) or as errors/requests (25/10000)');
  return Number(pct[1]);
}

// Multiwindow, multi-burn-rate alerts, as recommended in the Google SRE Workbook
// (chapter 5, "Alerting on SLOs"): alert when this much of the budget would be
// used within the long window, and the short window confirms it's still happening.
export const ALERT_POLICIES = [
  { severity: "page", budgetPercent: 2, long: 3600, short: 300 },
  { severity: "page", budgetPercent: 5, long: 6 * 3600, short: 1800 },
  { severity: "ticket", budgetPercent: 10, long: 3 * DAY, short: 6 * 3600 },
];

export function alertThresholds(percent, windowSeconds) {
  const budget = 1 - checkTarget(percent) / 100;
  return ALERT_POLICIES.map((p) => {
    const burn = (p.budgetPercent / 100) * windowSeconds / p.long;
    return { ...p, burn, errorRatePercent: burn * budget * 100 };
  });
}

// 300 -> "5m", 21600 -> "6h", 259200 -> "3d" (Prometheus range syntax)
export const promDuration = (s) => (s % DAY === 0 ? `${s / DAY}d` : s % 3600 === 0 ? `${s / 3600}h` : `${s / 60}m`);

// 14.4000000001 -> "14.4"
const num = (n) => String(Number(n.toPrecision(6)));

/** Prometheus alerting rules for the policies above, for the given error and total request selectors. */
export function prometheusRules(percent, windowSeconds, errors, total, name = "slo") {
  const budget = num(1 - checkTarget(percent) / 100);
  const ratio = (range) => `sum(rate(${errors}[${range}])) / sum(rate(${total}[${range}]))`;
  const rules = alertThresholds(percent, windowSeconds).map((p, i) => [
    `      - alert: ${name}_error_budget_burn_${p.severity}_${i + 1}`,
    "        expr: |",
    `          (${ratio(promDuration(p.long))}) > (${num(p.burn)} * ${budget})`,
    "          and",
    `          (${ratio(promDuration(p.short))}) > (${num(p.burn)} * ${budget})`,
    "        labels:",
    `          severity: ${p.severity}`,
    "        annotations:",
    `          summary: "${name}: ${p.budgetPercent}% of the ${promDuration(windowSeconds)} error budget used in ${promDuration(p.long)} (burn rate ${num(p.burn)})"`,
  ].join("\n"));
  return ["groups:", `  - name: ${name}-burn-rate`, "    rules:", ...rules].join("\n") + "\n";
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
