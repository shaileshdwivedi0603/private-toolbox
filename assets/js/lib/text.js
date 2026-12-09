// Text statistics, case conversion and placeholder text.

const segmenter = (granularity) => (typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity }) : null);

// Characters as a person sees them: an emoji or an accented letter counts once
export function graphemes(text) {
  const s = segmenter("grapheme");
  return s ? [...s.segment(text)].length : [...text].length;
}

export function wordList(text) {
  const s = segmenter("word");
  if (s) return [...s.segment(text)].filter((x) => x.isWordLike).map((x) => x.segment);
  return text.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) || [];
}

/** Counts for the word counter. Reading at 238 and speaking at 150 words a minute (common averages). */
export function countText(text) {
  const words = wordList(text);
  const sentences = (() => {
    const s = segmenter("sentence");
    if (s) return [...s.segment(text)].filter((x) => /[\p{L}\p{N}]/u.test(x.segment)).length;
    return (text.match(/[^.!?]*[\p{L}\p{N}][^.!?]*([.!?]+|$)/gu) || []).length;
  })();
  return {
    characters: graphemes(text),
    charactersNoSpaces: graphemes(text.replace(/\s/g, "")),
    words: words.length,
    sentences,
    paragraphs: text.split(/\n\s*\n/).filter((p) => p.trim()).length,
    lines: text ? text.split(/\r?\n/).length : 0,
    bytes: new TextEncoder().encode(text).length,
    readingSeconds: Math.round((words.length / 238) * 60),
    speakingSeconds: Math.round((words.length / 150) * 60),
  };
}

const STOP = new Set(("a an and are as at be but by for from has have he her his i in is it its of on or she so that the their them " +
  "they this to was we were will with you your not no do does did can could would should our us me my").split(" "));

/** The most used words (ignoring common ones like "the"), as [word, count]. */
export function topWords(text, n = 10) {
  const counts = new Map();
  for (const w of wordList(text.toLowerCase())) {
    if (STOP.has(w) || /^\d+$/.test(w)) continue;
    counts.set(w, (counts.get(w) || 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
}

// GSM-7: the characters a plain SMS can carry at 160 per message; ^{}\[~]|€ count twice
const GSM = "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM_EXT = "^{}\\[~]|€";

/** How many SMS messages a text needs: { encoding, units, perMessage, messages }. */
export function smsParts(text) {
  let units = 0, gsm = true;
  for (const ch of text) {
    if (GSM.includes(ch)) units += 1;
    else if (GSM_EXT.includes(ch)) units += 2;
    else { gsm = false; break; }
  }
  if (!gsm) units = [...text].reduce((n, ch) => n + (ch.codePointAt(0) > 0xffff ? 2 : 1), 0); // UCS-2 code units
  const [single, multi] = gsm ? [160, 153] : [70, 67];
  const messages = units === 0 ? 0 : units <= single ? 1 : Math.ceil(units / multi);
  return { encoding: gsm ? "GSM-7" : "Unicode (UCS-2)", units, perMessage: messages > 1 ? multi : single, messages };
}

// ---------- case conversion ----------

/** Splits any text into words: spaces, punctuation, snake_case, kebab-case and camelCase boundaries. */
export function splitWords(text) {
  return String(text)
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1 $2") // camelCase -> camel Case
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2") // HTTPServer -> HTTP Server
    .split(/[^\p{L}\p{N}']+/u)
    .filter(Boolean);
}

const SMALL = new Set("a an and as at but by en for if in nor of on or per the to v vs via up yet".split(" "));
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

function titleCase(line) {
  const parts = line.toLowerCase().split(/(\s+)/);
  const words = parts.filter((p) => p.trim());
  let i = 0;
  return parts.map((p) => {
    if (!p.trim()) return p;
    const first = i === 0, last = i === words.length - 1;
    i++;
    return !first && !last && SMALL.has(p) ? p : p.replace(/\p{L}/u, (c) => c.toUpperCase());
  }).join("");
}

const sentenceCase = (line) => line.toLowerCase()
  .replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (_, before, c) => before + c.toUpperCase())
  .replace(/\bi\b/g, "I");

const joined = (line, sep, fn) => splitWords(line).map(fn).join(sep);

export const CASES = [
  ["UPPER CASE", (l) => l.toUpperCase()],
  ["lower case", (l) => l.toLowerCase()],
  ["Title Case", titleCase],
  ["Sentence case", sentenceCase],
  ["camelCase", (l) => splitWords(l).map((w, i) => (i ? cap(w) : w.toLowerCase())).join("")],
  ["PascalCase", (l) => joined(l, "", cap)],
  ["snake_case", (l) => joined(l, "_", (w) => w.toLowerCase())],
  ["CONSTANT_CASE", (l) => joined(l, "_", (w) => w.toUpperCase())],
  ["kebab-case", (l) => joined(l, "-", (w) => w.toLowerCase())],
  ["Train-Case", (l) => joined(l, "-", cap)],
  ["dot.case", (l) => joined(l, ".", (w) => w.toLowerCase())],
  ["iNVERSE cASE", (l) => [...l].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join("")],
];

/** Converts each line separately, so a list of names converts as a list. */
export const convertCase = (text, fn) => String(text).split("\n").map(fn).join("\n");

// ---------- placeholder text ----------

const LOREM = ("lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna " +
  "aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure " +
  "in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa " +
  "qui officia deserunt mollit anim id est laborum praesent elementum facilisis leo vel fringilla phasellus faucibus scelerisque " +
  "eleifend donec pretium vulputate sapien nec sagittis aliquam malesuada bibendum arcu vitae").split(" ");
const OPENING = "Lorem ipsum dolor sit amet, consectetur adipiscing elit";

const between = (min, max, random) => min + Math.floor(random() * (max - min + 1));

function sentence(random) {
  const n = between(6, 14, random);
  const words = Array.from({ length: n }, () => LOREM[Math.floor(random() * LOREM.length)]);
  if (n > 8 && random() < 0.5) words[between(3, n - 3, random)] += ",";
  return `${cap(words.join(" "))}.`;
}

/** Placeholder text: `count` paragraphs, sentences or words. */
export function lorem(count, unit = "paragraphs", { classicStart = true, random = Math.random } = {}) {
  if (!Number.isInteger(count) || count < 1 || count > 1000) throw new Error("Choose a number from 1 to 1000");
  let result;
  if (unit === "words") {
    const words = Array.from({ length: count }, () => LOREM[Math.floor(random() * LOREM.length)]);
    if (classicStart) OPENING.toLowerCase().replace(",", "").split(" ").slice(0, count).forEach((w, i) => { words[i] = w; });
    return cap(words.join(" "));
  }
  const sentences = (n) => Array.from({ length: n }, () => sentence(random));
  if (unit === "sentences") result = [sentences(count)];
  else result = Array.from({ length: count }, () => sentences(between(4, 7, random)));
  if (classicStart) result[0][0] = `${OPENING}.`;
  return result.map((p) => p.join(" ")).join("\n\n");
}
