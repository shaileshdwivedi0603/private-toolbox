// Cron expressions in five formats ("dialects") that look alike but differ:
//   unix    Vixie cron / crontab: minute hour day-of-month month day-of-week
//   k8s     Kubernetes CronJob (robfig/cron): the same 5 fields, weekdays 0-6, ? allowed in the day fields
//   github  GitHub Actions on.schedule: 5 fields, always UTC, no @macros
//   aws     AWS EventBridge cron(): minute hour day-of-month month day-of-week year;
//           one day field must be ?, weekdays are 1-7 (SUN-SAT), and L, W and # are allowed
//   quartz  Quartz (Java): second minute hour day-of-month month day-of-week [year], days as in AWS
// Every field supports *, lists (1,2), ranges (1-5), steps (*/15, 1-30/5, 5/10) and
// month and weekday names (JAN, MON). Unix and Kubernetes also accept @hourly … @yearly.

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

const SECOND = { key: "second", label: "Second", min: 0, max: 59 };
const MINUTE = { key: "minute", label: "Minute", min: 0, max: 59 };
const HOUR = { key: "hour", label: "Hour", min: 0, max: 23 };
const DOM = { key: "dom", label: "Day of month", min: 1, max: 31 };
const MONTH = { key: "month", label: "Month", min: 1, max: 12, names: MONTHS };
// Weekdays are stored 0-6 (Sunday = 0) whatever the dialect writes
const DOW_UNIX = { key: "dow", label: "Day of week", min: 0, max: 7, names: DAYS }; // 7 is Sunday too
const DOW_06 = { key: "dow", label: "Day of week", min: 0, max: 6, names: DAYS };
const DOW_17 = { key: "dow", label: "Day of week", min: 1, max: 7, names: DAYS }; // 1 = Sunday
const year = (max) => ({ key: "year", label: "Year", min: 1970, max });

export const DIALECTS = {
  unix: { name: "Unix / Linux crontab", short: "Unix", fields: [MINUTE, HOUR, DOM, MONTH, DOW_UNIX], macros: true },
  k8s: { name: "Kubernetes CronJob", short: "Kubernetes", fields: [MINUTE, HOUR, DOM, MONTH, DOW_06], macros: true, question: true },
  github: { name: "GitHub Actions", short: "GitHub Actions", fields: [MINUTE, HOUR, DOM, MONTH, DOW_06], utc: true },
  aws: { name: "AWS EventBridge", short: "AWS EventBridge", fields: [MINUTE, HOUR, DOM, MONTH, DOW_17, year(2199)],
    question: true, oneDay: true, special: true, utc: true },
  quartz: { name: "Quartz (Java)", short: "Quartz", fields: [SECOND, MINUTE, HOUR, DOM, MONTH, DOW_17, year(2099)],
    optionalYear: true, question: true, oneDay: true, special: true },
};

const MACROS = {
  "@yearly": "0 0 1 1 *", "@annually": "0 0 1 1 *", "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0", "@daily": "0 0 * * *", "@midnight": "0 0 * * *", "@hourly": "0 * * * *",
};

export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December"];
export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export class CronError extends Error {}

function dialectOf(key) {
  const d = DIALECTS[key];
  if (!d) throw new CronError(`Unknown cron format "${key}"`);
  return d;
}

function parseValue(text, field, dialect) {
  const upper = text.toUpperCase();
  if (field.names) {
    const i = field.names.indexOf(upper);
    if (i !== -1) return i + field.min;
  }
  if (!/^\d+$/.test(text)) {
    if (/[LW#?]/i.test(text) && !dialect.special) {
      throw new CronError(`${field.label}: "${text}" uses ${/\?/.test(text) ? "?" : "L, W or #"}, which works in Quartz and AWS EventBridge but not in ${dialect.short} cron`);
    }
    throw new CronError(`${field.label}: "${text}" is not a valid value`);
  }
  const value = Number(text);
  if (value < field.min || value > field.max) {
    let hint = "";
    if (field === DOW_06 && value === 7) hint = ". Use 0 or SUN for Sunday";
    if (field === DOW_17 && value === 0) hint = ". Here 1 is Sunday and 7 is Saturday";
    throw new CronError(`${field.label}: ${value} is out of range (${field.min}-${field.max})${hint}`);
  }
  return value;
}

function parseField(text, field, dialect) {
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
      start = parseValue(a, field, dialect);
      end = parseValue(b, field, dialect);
      if (start > end) throw new CronError(`${field.label}: range "${rangePart}" goes backwards`);
    } else {
      start = parseValue(rangePart, field, dialect);
      // "5/10" means "from 5 to the maximum, every 10" (Vixie cron behaviour)
      end = stepPart !== undefined ? field.max : start;
    }
    for (let v = start; v <= end; v += step) values.add(v);
  }
  if (field.key === "dow") {
    if (field === DOW_17) return new Set([...values].map((v) => v - 1)); // stored as 0-6
    if (values.has(7)) { values.delete(7); values.add(0); } // 7 is another way to write Sunday
  }
  return values;
}

const all = (field) => new Set(Array.from({ length: field.max - field.min + 1 }, (_, i) => field.min + i));

// L, LW, L-3 and 15W in the day-of-month field (Quartz and AWS)
function parseDomSpecial(text, dialect) {
  const t = text.toUpperCase();
  if (t === "L") return { last: 0 };
  if (t === "LW") return { lastWeekday: true };
  let m = /^L-(\d+)$/.exec(t);
  if (m) {
    if (dialect !== DIALECTS.quartz) throw new CronError(`Day of month: "${text}" (days before the last) works in Quartz only`);
    if (Number(m[1]) > 30) throw new CronError(`Day of month: "${text}" is more than 30 days before the last day`);
    return { last: Number(m[1]) };
  }
  m = /^(\d+)W$/.exec(t);
  if (m) return { nearestWeekday: parseValue(m[1], DOM, dialect) };
  return null;
}

// 6L (last Friday) and 2#1 (first Monday) in the day-of-week field, 1 = Sunday
function parseDowSpecial(text, dialect) {
  const t = text.toUpperCase();
  let m = /^(\d|[A-Z]{3})L$/.exec(t);
  if (m) return { lastOf: parseValue(m[1], DOW_17, dialect) - 1 };
  m = /^(\d|[A-Z]{3})#(\d)$/.exec(t);
  if (m) {
    const n = Number(m[2]);
    if (n < 1 || n > 5) throw new CronError(`Day of week: in "${text}" the number after # must be 1-5`);
    return { nth: n, of: parseValue(m[1], DOW_17, dialect) - 1 };
  }
  return null;
}

// AWS rate(5 minutes): a fixed interval counted from when the rule was created
function parseRate(text) {
  const m = /^rate\(\s*(\d+)\s+([a-z]+)\s*\)$/i.exec(text);
  if (!m) throw new CronError('Write a rate as rate(5 minutes), rate(1 hour) or rate(7 days)');
  const value = Number(m[1]), unit = m[2].toLowerCase();
  const base = unit.replace(/s$/, "");
  if (!["minute", "hour", "day"].includes(base)) throw new CronError(`rate(): the unit must be minutes, hours or days, not "${m[2]}"`);
  if (value < 1) throw new CronError("rate(): the value must be 1 or more");
  if ((value === 1) !== (unit === base)) {
    throw new CronError(`rate(): AWS needs "${value} ${value === 1 ? base : `${base}s`}" (singular for 1, plural otherwise)`);
  }
  return { value, unit: base };
}

// Strips quotes, as in a GitHub workflow (- cron: '30 5 * * 1'), and AWS's cron( … )
function clean(expression) {
  let text = String(expression).trim();
  const quoted = /^(['"])(.*)\1$/.exec(text);
  if (quoted) text = quoted[2].trim();
  return text.replace(/\s+/g, " ");
}

function fieldCountHint(count, dialect) {
  if (count === 6 && dialect.fields.length === 5) return " A 6-field expression is Quartz (seconds first) or AWS EventBridge (year last): choose that format above.";
  if (count === 7 && dialect.fields.length === 5) return " A 7-field expression is Quartz (seconds first, year last): choose Quartz above.";
  if (count === 5 && dialect.fields.length > 5) return " A 5-field expression is standard cron: choose Unix, Kubernetes or GitHub Actions above.";
  return "";
}

/** Parses an expression into Sets of allowed values, plus any L/W/# rules and the text of each field. */
export function parseCron(expression, dialectKey = "unix") {
  const dialect = dialectOf(dialectKey);
  let text = clean(expression);
  if (!text) throw new CronError("Enter a cron expression, for example */5 * * * *");
  if (dialect === DIALECTS.aws) {
    if (/^rate\(/i.test(text)) return { dialect: dialectKey, rate: parseRate(text) };
    const wrapped = /^cron\((.*)\)$/i.exec(text);
    if (wrapped) text = wrapped[1].trim();
  }
  if (dialect === DIALECTS.k8s && /^(CRON_)?TZ=/i.test(text)) {
    throw new CronError("Kubernetes rejects TZ= and CRON_TZ= in the schedule. Set spec.timeZone (for example Asia/Kolkata) instead");
  }
  const lower = text.toLowerCase();
  if (lower.startsWith("@")) {
    if (!dialect.macros) throw new CronError(`${dialect.short} doesn't accept @ shortcuts like ${text}. Write the 5 fields instead (for example 0 0 * * * for @daily)`);
    if (lower === "@reboot") throw new CronError("@reboot runs once at system start-up, so it has no schedule to show");
    if (!MACROS[lower]) throw new CronError(`Unknown macro "${text}". Supported: ${Object.keys(MACROS).join(", ")}`);
    text = MACROS[lower];
  }
  let parts = text.split(" ");
  const { fields } = dialect;
  if (dialect.optionalYear && parts.length === fields.length - 1) parts = [...parts, "*"];
  if (parts.length !== fields.length) {
    const names = fields.map((f) => f.label.toLowerCase().replace(/ /g, "-")).join(" ");
    throw new CronError(`Expected ${dialect.optionalYear ? `${fields.length - 1} or ${fields.length}` : fields.length} fields (${names}) ` +
      `but found ${parts.length}.${fieldCountHint(parts.length, dialect)}`);
  }

  const result = { dialect: dialectKey, text: {}, second: new Set([0]), year: null, hasSeconds: fields[0] === SECOND };
  fields.forEach((field, i) => {
    const part = parts[i];
    result.text[field.key] = part;
    const isDay = field.key === "dom" || field.key === "dow";
    if (part === "?") {
      if (!(isDay && dialect.question)) {
        throw new CronError(`${field.label}: "?" ${isDay ? `works in Quartz, AWS EventBridge and Kubernetes but not in ${dialect.short} cron` : "is only allowed in the day fields"}`);
      }
      result[field.key] = all(field.key === "dow" ? DOW_06 : field);
      return;
    }
    if (dialect.special && field.key === "dom") {
      const special = parseDomSpecial(part, dialect);
      if (special) { result.domSpecial = special; result.dom = new Set(); return; }
    }
    if (dialect.special && field.key === "dow") {
      if (part.toUpperCase() === "L") { result.dow = new Set([6]); return; } // L alone = Saturday
      const special = parseDowSpecial(part, dialect);
      if (special) { result.dowSpecial = special; result.dow = new Set(); return; }
    }
    if (field.key === "year" && part === "*") return; // any year
    result[field.key] = parseField(part, field, dialect);
  });

  // Vixie cron rule: if both day fields are restricted, a day matches if EITHER matches.
  // Quartz and AWS require ? in one of them, so the other alone decides.
  result.domStar = /^[*?]/.test(parts[fields.indexOf(DOM)]);
  result.dowStar = /^[*?]/.test(result.text.dow);
  if (dialect.oneDay) {
    const q = [result.text.dom === "?", result.text.dow === "?"];
    if (q[0] && q[1]) throw new CronError("Only one of day-of-month and day-of-week can be ?");
    if (!q[0] && !q[1]) {
      throw new CronError(`${dialect.short} needs ? in day-of-month or day-of-week: put ? in the one you don't use ` +
        `(for example ${dialect === DIALECTS.aws ? "cron(0 9 ? * MON-FRI *)" : "0 0 9 ? * MON-FRI"})`);
    }
  }
  return result;
}

// ---------- matching days, including L, W and # ----------

const daysIn = (y, mo) => new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
const weekday = (y, mo, d) => new Date(Date.UTC(y, mo, d)).getUTCDay();

function nearestWeekday(y, mo, day) {
  const last = daysIn(y, mo);
  if (day > last) return -1;
  const w = weekday(y, mo, day);
  if (w === 6) return day === 1 ? 3 : day - 1; // Saturday: Friday, or Monday the 3rd
  if (w === 0) return day === last ? day - 2 : day + 1; // Sunday: Monday, or Friday before
  return day;
}

function domMatches(cron, y, mo, d) {
  const s = cron.domSpecial;
  if (!s) return cron.dom.has(d);
  const last = daysIn(y, mo);
  if (s.last !== undefined) return d === last - s.last;
  if (s.lastWeekday) return d === nearestWeekday(y, mo, last);
  return d === nearestWeekday(y, mo, s.nearestWeekday);
}

function dowMatches(cron, y, mo, d, w) {
  const s = cron.dowSpecial;
  if (!s) return cron.dow.has(w);
  if (s.lastOf !== undefined) return w === s.lastOf && d + 7 > daysIn(y, mo);
  return w === s.of && Math.ceil(d / 7) === s.nth;
}

function dayMatches(cron, y, mo, d, w) {
  const dom = domMatches(cron, y, mo, d);
  const dow = dowMatches(cron, y, mo, d, w);
  return cron.domStar || cron.dowStar ? dom && dow : dom || dow;
}

/**
 * The next `count` run times after `from`, in local time or UTC.
 * Skips whole years, months, days and hours that can't match, so even rare
 * schedules (like Feb 29) are found quickly. Searches up to 8 years ahead,
 * or to the end of the last year a year field allows.
 */
export function nextRuns(expression, from = new Date(), count = 10, { utc = false, dialect = "unix" } = {}) {
  const cron = parseCron(expression, dialect);
  if (cron.rate) return []; // depends on when the rule was created
  const g = utc
    ? { Y: "getUTCFullYear", M: "getUTCMonth", D: "getUTCDate", W: "getUTCDay", h: "getUTCHours", m: "getUTCMinutes", s: "getUTCSeconds" }
    : { Y: "getFullYear", M: "getMonth", D: "getDate", W: "getDay", h: "getHours", m: "getMinutes", s: "getSeconds" };
  const make = utc
    ? (y, mo, d, h, mi, s = 0) => new Date(Date.UTC(y, mo, d, h, mi, s))
    : (y, mo, d, h, mi, s = 0) => new Date(y, mo, d, h, mi, s);

  let t = new Date(from.getTime());
  t = cron.hasSeconds
    ? make(t[g.Y](), t[g.M](), t[g.D](), t[g.h](), t[g.m](), t[g.s]() + 1) // next whole second
    : make(t[g.Y](), t[g.M](), t[g.D](), t[g.h](), t[g.m]() + 1); // next whole minute
  const lastYear = cron.year ? Math.max(...cron.year) : Infinity;
  const limit = cron.year ? make(lastYear + 1, 0, 1, 0, 0).getTime() : from.getTime() + 8 * 366 * 24 * 3600 * 1000;
  const runs = [];
  // Always move forward, even where a daylight-saving change makes local
  // wall-clock times repeat or disappear
  const step = cron.hasSeconds ? 1000 : 60_000;
  const advance = (next) => (next.getTime() > t.getTime() ? next : new Date(t.getTime() + step));
  while (runs.length < count && t.getTime() < limit) {
    const y = t[g.Y](), mo = t[g.M](), d = t[g.D](), h = t[g.h](), mi = t[g.m](), s = t[g.s]();
    if (cron.year && !cron.year.has(y)) { if (y > lastYear) break; t = advance(make(y + 1, 0, 1, 0, 0)); continue; }
    if (!cron.month.has(mo + 1)) { t = advance(make(y, mo + 1, 1, 0, 0)); continue; }
    if (!dayMatches(cron, y, mo, d, t[g.W]())) { t = advance(make(y, mo, d + 1, 0, 0)); continue; }
    if (!cron.hour.has(h)) { t = advance(make(y, mo, d, h + 1, 0)); continue; }
    if (!cron.minute.has(mi)) { t = advance(make(y, mo, d, h, mi + 1)); continue; }
    if (cron.hasSeconds && !cron.second.has(s)) { t = advance(make(y, mo, d, h, mi, s + 1)); continue; }
    runs.push(t);
    t = advance(cron.hasSeconds ? make(y, mo, d, h, mi, s + 1) : make(y, mo, d, h, mi + 1));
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
// "*/15", and "0/15" where 0 is the field's first value, both mean "every 15"
const stepOf = (text, min = 0) => (new RegExp(`^(?:\\*|${min})\\/(\\d+)$`).exec(text) || [])[1];
const ordinal = (n) => {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
const NTH = ["first", "second", "third", "fourth", "fifth"];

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
  const { minute, hour, second } = cron;
  // a single second (Quartz) becomes part of the clock time: 09:00:30
  const onlySecond = second.size === 1 ? [...second][0] : null;
  const sec = onlySecond ? `:${pad(onlySecond)}` : "";
  if (minute.size === 1 && !isAll(hour, 0, 23) && hour.size <= 8 && !stepOf(cron.text.hour)) {
    const m = [...minute][0];
    return `At ${joinList([...hour].sort((a, b) => a - b).map((h) => `${pad(h)}:${pad(m)}${sec}`))}`;
  }
  if (onlySecond) return `At second ${onlySecond}, ${lowerFirst(minuteHourPhrase(cron))}`;
  return minuteHourPhrase(cron);
}

function minuteHourPhrase(cron) {
  const { minute, hour } = cron;
  if (minute.size === 1 && isAll(hour, 0, 23)) {
    return [...minute][0] === 0 ? "At the start of every hour" : `At minute ${[...minute][0]} of every hour`;
  }
  if (minute.size === 1 && stepOf(cron.text.hour)) {
    return `At minute ${[...minute][0]} of every ${ordinal(Number(stepOf(cron.text.hour)))} hour`;
  }
  const phrase = minutePhrase(cron) + hourPhrase(cron);
  return phrase[0].toUpperCase() + phrase.slice(1);
}

const lowerFirst = (s) => s[0].toLowerCase() + s.slice(1);

// Seconds (Quartz only): "Every 30 seconds", "At seconds 0 and 30"
function secondPhrase(cron) {
  const { second } = cron;
  if (!cron.hasSeconds || second.size === 1) return "";
  if (isAll(second, 0, 59)) return "Every second";
  const step = stepOf(cron.text.second);
  if (step) return `Every ${step} seconds`;
  return `At seconds ${describeNamed(second, String)}`;
}

function dayPhrase(cron) {
  const domAll = !cron.domSpecial && isAll(cron.dom, 1, 31);
  const dowAll = !cron.dowSpecial && isAll(cron.dow, 0, 6);
  let dom = "", dow = "";
  const s = cron.domSpecial;
  if (s) {
    if (s.last === 0) dom = "on the last day of the month";
    else if (s.last) dom = `${s.last} day${s.last > 1 ? "s" : ""} before the last day of the month`;
    else if (s.lastWeekday) dom = "on the last weekday (Monday to Friday) of the month";
    else dom = `on the weekday (Monday to Friday) nearest day ${s.nearestWeekday} of the month`;
  } else if (!domAll) {
    const step = stepOf(cron.text.dom, 1);
    dom = step ? `every ${ordinal(Number(step))} day of the month`
      : `on day${cron.dom.size > 1 ? "s" : ""} ${describeNamed(cron.dom, String)} of the month`;
  }
  const w = cron.dowSpecial;
  if (w) dow = w.lastOf !== undefined ? `on the last ${DAY_NAMES[w.lastOf]} of the month` : `on the ${NTH[w.nth - 1]} ${DAY_NAMES[w.of]} of the month`;
  else if (!dowAll) dow = `on ${describeNamed(cron.dow, (d) => DAY_NAMES[d])}`;
  if (dom && dow) {
    return cron.domStar || cron.dowStar ? `, ${dom}, ${dow}` : `, ${dom}, or ${dow}`;
  }
  return dom ? `, ${dom}` : dow ? `, ${dow}` : "";
}

function monthPhrase(cron) {
  if (isAll(cron.month, 1, 12)) return "";
  return `, in ${describeNamed(cron.month, (m) => MONTH_NAMES[m - 1])}`;
}

const yearPhrase = (cron) => (cron.year ? `, in ${describeNamed(cron.year, String)}` : "");

export function describeCron(expression, dialect = "unix") {
  const cron = parseCron(expression, dialect);
  if (cron.rate) {
    const { value, unit } = cron.rate;
    return `Every ${value === 1 ? unit : `${value} ${unit}s`}, counted from when the rule is created.`;
  }
  const seconds = secondPhrase(cron);
  let time = timePhrase(cron);
  if (seconds) {
    const everything = isAll(cron.minute, 0, 59) && isAll(cron.hour, 0, 23);
    time = everything ? seconds : `${seconds}, ${/^At \d/.test(time) ? `during ${time.slice(3)}` : lowerFirst(time)}`;
  }
  return `${time}${dayPhrase(cron)}${monthPhrase(cron)}${yearPhrase(cron)}.`;
}

// ---------- converting between formats ----------

// MON-FRI, SUN,SAT: weekday names read the same in every format
const dayNames = (set) => runsOf(set).map(([a, b]) => (a === b ? DAYS[a] : b === a + 1 ? `${DAYS[a]},${DAYS[b]}` : `${DAYS[a]}-${DAYS[b]}`)).join(",");

// "a/n" steps: start form (0/15) for Quartz and AWS, */15 or a-max/15 for the rest
function portableStep(text, field, target) {
  return text.split(",").map((part) => {
    const m = /^(\*|\d+)\/(\d+)$/.exec(part);
    if (!m) return part;
    const start = m[1] === "*" ? field.min : Number(m[1]);
    if (DIALECTS[target].special) return `${start}/${m[2]}`;
    return start === field.min ? `*/${m[2]}` : `${start}-${field.max}/${m[2]}`;
  }).join(",");
}

/** The same schedule written for another format; throws a CronError explaining why when it can't be. */
export function convertCron(expression, from, to) {
  const cron = parseCron(expression, from);
  const target = dialectOf(to);
  if (from === to) return clean(expression);
  if (cron.rate) throw new CronError("rate() counts from when the rule was created, so it has no exact cron equivalent");
  if (cron.hasSeconds && !(cron.second.size === 1 && cron.second.has(0)) && target.fields[0] !== SECOND) {
    throw new CronError(`${target.short} cron has no seconds field; only Quartz can run more often than once a minute`);
  }
  if (cron.year && !target.fields.some((f) => f.key === "year")) {
    throw new CronError(`${target.short} cron has no year field`);
  }
  if ((cron.domSpecial || cron.dowSpecial) && !target.special) {
    throw new CronError(`${target.short} cron has no L, W or # (last day, nearest weekday, nth weekday). ` +
      "A common workaround is to run on the possible days and check the date in the script");
  }

  const domAny = /^[*?]$/.test(cron.text.dom), dowAny = /^[*?]$/.test(cron.text.dow);
  let dom = cron.domSpecial ? cron.text.dom.toUpperCase() : portableStep(cron.text.dom, DOM, to);
  let dow = cron.dowSpecial
    ? (cron.dowSpecial.lastOf !== undefined ? `${cron.dowSpecial.lastOf + 1}L` : `${cron.dowSpecial.of + 1}#${cron.dowSpecial.nth}`)
    : dowAny ? "*" : dayNames(cron.dow);
  if (target.oneDay) {
    if (!domAny && !dowAny) {
      throw new CronError(cron.domStar || cron.dowStar
        ? `This uses both day fields at once, which ${target.short} doesn't allow (one must be ?)`
        : `This runs when EITHER day field matches; ${target.short} allows only one day field, so it needs two schedules`);
    }
    if (dowAny) dow = "?";
    else dom = "?";
  } else if (domAny) {
    dom = "*";
  }
  const text = {
    second: cron.hasSeconds ? portableStep(cron.text.second, SECOND, to) : "0",
    minute: portableStep(cron.text.minute, MINUTE, to),
    hour: portableStep(cron.text.hour, HOUR, to),
    dom, month: portableStep(cron.text.month, MONTH, to), dow,
    year: cron.year ? cron.text.year : "*",
  };
  const fields = target.fields.map((f) => text[f.key]);
  if (target.optionalYear && text.year === "*") fields.pop();
  const result = to === "aws" ? `cron(${fields.join(" ")})` : fields.join(" ");
  parseCron(result, to); // must be valid in the target format
  return result;
}

/** Things worth knowing about this schedule in this format: time zone, limits, surprises. */
export function cronNotes(expression, dialectKey) {
  const cron = parseCron(expression, dialectKey);
  const notes = [];
  if (cron.rate) {
    notes.push("A rate() schedule counts from when the rule is created, so its exact run times can't be listed here.");
    return notes;
  }
  const zone = {
    unix: "Runs in the server's time zone, unless the crontab sets CRON_TZ (cronie) or TZ.",
    k8s: "Runs in spec.timeZone if set (for example Asia/Kolkata); otherwise in the kube-controller-manager's time zone, usually UTC.",
    github: "Always runs in UTC.",
    aws: "EventBridge rules always run in UTC. EventBridge Scheduler can use a time zone instead.",
    quartz: "Runs in the scheduler's time zone unless the trigger sets one.",
  }[dialectKey];
  notes.push(zone);
  if (!cron.domStar && !cron.dowStar) {
    notes.push("Both day-of-month and day-of-week are set, so it runs on days that match EITHER one (a common surprise).");
  }
  if (dialectKey === "github") {
    const runs = nextRuns(expression, new Date(Date.UTC(2030, 0, 1)), 6, { utc: true, dialect: "github" });
    const gap = Math.min(...runs.slice(1).map((r, i) => (r - runs[i]) / 60_000));
    if (gap < 5) notes.push(`GitHub runs scheduled workflows at most once every 5 minutes; this asks for every ${gap === 1 ? "minute" : `${gap} minutes`}.`);
    notes.push("Scheduled runs can start late when GitHub is busy, and they stop on public repositories after 60 days with no activity.");
  }
  if (dialectKey === "k8s") notes.push("Set spec.startingDeadlineSeconds and concurrencyPolicy too, so missed or overlapping runs behave as you expect.");
  return notes;
}
