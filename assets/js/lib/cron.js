// Standard 5-field cron (Vixie cron / crontab):  minute hour day-of-month month day-of-week
// Supports *, lists (1,2), ranges (1-5), steps (*/15, 1-30/5, 5/10), month and
// weekday names (JAN, MON), and the @hourly/@daily/@weekly/@monthly/@yearly macros.

const FIELDS = [
  { key: "minute", label: "Minute", min: 0, max: 59 },
  { key: "hour", label: "Hour", min: 0, max: 23 },
  { key: "dom", label: "Day of month", min: 1, max: 31 },
  { key: "month", label: "Month", min: 1, max: 12,
    names: ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"] },
  { key: "dow", label: "Day of week", min: 0, max: 7, names: ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] },
];

const MACROS = {
  "@yearly": "0 0 1 1 *", "@annually": "0 0 1 1 *", "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0", "@daily": "0 0 * * *", "@midnight": "0 0 * * *", "@hourly": "0 * * * *",
};

export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December"];
export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export class CronError extends Error {}

function parseValue(text, field) {
  const upper = text.toUpperCase();
  if (field.names) {
    const i = field.names.indexOf(upper);
    if (i !== -1) return i + field.min;
  }
  if (!/^\d+$/.test(text)) {
    throw new CronError(`${field.label}: "${text}" is not a valid value`);
  }
  const value = Number(text);
  if (value < field.min || value > field.max) {
    throw new CronError(`${field.label}: ${value} is out of range (${field.min}-${field.max})`);
  }
  return value;
}

function parseField(text, field) {
  const values = new Set();
  for (const part of text.split(",")) {
    if (part === "") throw new CronError(`${field.label}: empty item in the list "${text}"`);
    const [rangePart, stepPart, extra] = part.split("/");
    if (extra !== undefined) throw new CronError(`${field.label}: "${part}" has more than one "/"`);
    let step = 1;
    if (stepPart !== undefined) {
      if (!/^\d+$/.test(stepPart) || Number(stepPart) === 0) {
        throw new CronError(`${field.label}: step "${stepPart}" must be a whole number of 1 or more`);
      }
      step = Number(stepPart);
    }
    let start, end;
    if (rangePart === "*") {
      [start, end] = [field.min, field.max];
    } else if (rangePart.includes("-")) {
      const [a, b] = rangePart.split("-");
      start = parseValue(a, field);
      end = parseValue(b, field);
      if (start > end) throw new CronError(`${field.label}: range "${rangePart}" goes backwards`);
    } else {
      start = parseValue(rangePart, field);
      // "5/10" means "from 5 to the maximum, every 10" (Vixie cron behaviour)
      end = stepPart !== undefined ? field.max : start;
    }
    for (let v = start; v <= end; v += step) values.add(v);
  }
  // Day of week: 7 is another way to write Sunday
  if (field.key === "dow" && values.has(7)) { values.delete(7); values.add(0); }
  return values;
}

// Returns { minute, hour, dom, month, dow } as Sets, plus the original text of each field.
export function parseCron(expression) {
  let text = String(expression).trim().replace(/\s+/g, " ");
  if (!text) throw new CronError("Enter a cron expression, for example */5 * * * *");
  const lower = text.toLowerCase();
  if (lower === "@reboot") throw new CronError("@reboot runs once at system start-up, so it has no schedule to show");
  if (lower.startsWith("@")) {
    if (!MACROS[lower]) throw new CronError(`Unknown macro "${text}". Supported: ${Object.keys(MACROS).join(", ")}`);
    text = MACROS[lower];
  }
  const parts = text.split(" ");
  if (parts.length !== 5) {
    throw new CronError(`Expected 5 fields (minute hour day-of-month month day-of-week) but found ${parts.length}. ` +
      "Formats with seconds or years (Quartz, AWS) are not standard cron.");
  }
  const result = { text: Object.fromEntries(FIELDS.map((f, i) => [f.key, parts[i]])) };
  FIELDS.forEach((field, i) => { result[field.key] = parseField(parts[i], field); });
  // Vixie cron rule: if both day fields are restricted, a day matches if EITHER matches
  result.domStar = parts[2].startsWith("*");
  result.dowStar = parts[4].startsWith("*");
  return result;
}

function dayMatches(cron, dayOfMonth, dayOfWeek) {
  const dom = cron.dom.has(dayOfMonth);
  const dow = cron.dow.has(dayOfWeek);
  return cron.domStar || cron.dowStar ? dom && dow : dom || dow;
}

// The next `count` run times after `from`, in local time or UTC.
// Skips whole months, days and hours that can't match, so even rare
// schedules (like Feb 29) are found quickly. Searches up to 8 years ahead.
export function nextRuns(expression, from = new Date(), count = 10, { utc = false } = {}) {
  const cron = parseCron(expression);
  const g = utc
    ? { Y: "getUTCFullYear", M: "getUTCMonth", D: "getUTCDate", W: "getUTCDay", h: "getUTCHours", m: "getUTCMinutes" }
    : { Y: "getFullYear", M: "getMonth", D: "getDate", W: "getDay", h: "getHours", m: "getMinutes" };
  const make = utc
    ? (y, mo, d, h, mi) => new Date(Date.UTC(y, mo, d, h, mi))
    : (y, mo, d, h, mi) => new Date(y, mo, d, h, mi);

  let t = new Date(from.getTime());
  t = make(t[g.Y](), t[g.M](), t[g.D](), t[g.h](), t[g.m]() + 1); // next whole minute
  const limit = from.getTime() + 8 * 366 * 24 * 3600 * 1000;
  const runs = [];
  // Always move forward, even where a daylight-saving change makes local
  // wall-clock times repeat or disappear
  const advance = (next) => (next.getTime() > t.getTime() ? next : new Date(t.getTime() + 60_000));
  while (runs.length < count && t.getTime() <= limit) {
    const y = t[g.Y](), mo = t[g.M](), d = t[g.D](), h = t[g.h](), mi = t[g.m]();
    if (!cron.month.has(mo + 1)) { t = advance(make(y, mo + 1, 1, 0, 0)); continue; }
    if (!dayMatches(cron, d, t[g.W]())) { t = advance(make(y, mo, d + 1, 0, 0)); continue; }
    if (!cron.hour.has(h)) { t = advance(make(y, mo, d, h + 1, 0)); continue; }
    if (!cron.minute.has(mi)) { t = advance(make(y, mo, d, h, mi + 1)); continue; }
    runs.push(t);
    t = advance(make(y, mo, d, h, mi + 1));
  }
  return runs;
}

// ---------- plain-English description ----------

const pad = (n) => String(n).padStart(2, "0");

function joinList(items) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

// Sorted values -> runs of consecutive numbers, e.g. [1,2,3,5] -> [[1,3],[5,5]]
function runsOf(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const runs = [];
  for (const v of sorted) {
    const last = runs[runs.length - 1];
    if (last && v === last[1] + 1) last[1] = v;
    else runs.push([v, v]);
  }
  return runs;
}

// Describes a set using names: "Monday through Friday", "January, April and July"
function describeNamed(values, nameOf) {
  return joinList(runsOf(values).map(([a, b]) => {
    if (a === b) return nameOf(a);
    if (b === a + 1) return `${nameOf(a)}, ${nameOf(b)}`;
    return `${nameOf(a)} through ${nameOf(b)}`;
  }));
}

const isAll = (values, min, max) => values.size === max - min + 1;
const stepOf = (text) => (/^\*\/(\d+)$/.exec(text) || [])[1];
const ordinal = (n) => {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

function minutePhrase(cron) {
  const { minute } = cron;
  const text = cron.text.minute;
  if (isAll(minute, 0, 59)) return "every minute";
  if (stepOf(text)) return `every ${stepOf(text)} minutes`;
  const range = /^(\d+)-(\d+)(?:\/(\d+))?$/.exec(text);
  if (range) {
    return range[3] ? `every ${range[3]} minutes from minute ${range[1]} through ${range[2]}`
      : `every minute from minute ${range[1]} through ${range[2]}`;
  }
  const items = describeNamed(minute, String);
  return minute.size === 1 ? `at minute ${items}` : `at minutes ${items}`;
}

function hourPhrase(cron) {
  const { hour } = cron;
  const text = cron.text.hour;
  if (isAll(hour, 0, 23)) return "";
  if (stepOf(text)) return `, every ${ordinal(Number(stepOf(text)))} hour`;
  const runs = runsOf(hour);
  return `, ${joinList(runs.map(([a, b]) =>
    a === b ? `between ${pad(a)}:00 and ${pad(a)}:59` : `between ${pad(a)}:00 and ${pad(b)}:59`))}`;
}

function timePhrase(cron) {
  const { minute, hour } = cron;
  if (minute.size === 1 && !isAll(hour, 0, 23) && hour.size <= 8 && !stepOf(cron.text.hour)) {
    const m = [...minute][0];
    return `At ${joinList([...hour].sort((a, b) => a - b).map((h) => `${pad(h)}:${pad(m)}`))}`;
  }
  if (minute.size === 1 && isAll(hour, 0, 23)) {
    return [...minute][0] === 0 ? "At the start of every hour" : `At minute ${[...minute][0]} of every hour`;
  }
  if (minute.size === 1 && stepOf(cron.text.hour)) {
    return `At minute ${[...minute][0]} of every ${ordinal(Number(stepOf(cron.text.hour)))} hour`;
  }
  const phrase = minutePhrase(cron) + hourPhrase(cron);
  return phrase[0].toUpperCase() + phrase.slice(1);
}

function dayPhrase(cron) {
  const domAll = isAll(cron.dom, 1, 31);
  const dowAll = isAll(cron.dow, 0, 6);
  let dom = "", dow = "";
  if (!domAll) {
    const step = stepOf(cron.text.dom);
    dom = step ? `every ${ordinal(Number(step))} day of the month`
      : `on day${cron.dom.size > 1 ? "s" : ""} ${describeNamed(cron.dom, String)} of the month`;
  }
  if (!dowAll) dow = `on ${describeNamed(cron.dow, (d) => DAY_NAMES[d])}`;
  if (dom && dow) {
    return cron.domStar || cron.dowStar ? `, ${dom}, ${dow}` : `, ${dom}, or ${dow}`;
  }
  return dom ? `, ${dom}` : dow ? `, ${dow}` : "";
}

function monthPhrase(cron) {
  if (isAll(cron.month, 1, 12)) return "";
  return `, in ${describeNamed(cron.month, (m) => MONTH_NAMES[m - 1])}`;
}

export function describeCron(expression) {
  const cron = parseCron(expression);
  return `${timePhrase(cron)}${dayPhrase(cron)}${monthPhrase(cron)}.`;
}
