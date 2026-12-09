// A SQL formatter for everyday queries in any common dialect (PostgreSQL,
// MySQL, SQL Server, SQLite, BigQuery…). It reflows whitespace only: strings,
// quoted names and comments are copied exactly, so the query's meaning can't change.

const KEYWORDS = new Set(`add all alter and any as asc between by case cast check column constraint create cross current_date
current_time current_timestamp database default delete desc distinct drop else end except exists false fetch filter first
following for foreign from full group having if ilike in index inner insert intersect interval into is join key last lateral
left like limit natural not null nulls offset on or order outer over partition preceding primary range recursive references
replace returning right row rows select set table then to top true truncate union unique unbounded update using values view
when where window with within`.split(/\s+/));

// Clauses that start a new line; the words after them are indented
const CLAUSES = ["with recursive", "with", "select distinct", "select", "from", "where", "group by", "having", "order by",
  "limit", "offset", "fetch", "union all", "union", "intersect", "except", "insert into", "values", "update", "set",
  "delete from", "returning", "window", "on conflict", "do update set", "create table", "alter table", "drop table"];
const JOINS = ["left outer join", "right outer join", "full outer join", "left join", "right join", "full join", "inner join",
  "cross join", "natural join", "join"];
// Clauses whose comma-separated items each go on their own line
const LISTS = new Set(["select", "select distinct", "group by", "order by", "set", "do update set", "returning", "with", "with recursive", "values", "window"]);
// Clauses whose contents stay on the same line
const INLINE = new Set(["limit", "offset", "fetch", "union all", "union", "intersect", "except"]);
// Words followed by a bracket that aren't function calls: IN (…), VALUES (…), AS (…)
const NOT_FUNCTIONS = new Set(`in values exists as on using over filter within and or not any all from join where select when then
else by is like ilike between into table set with case union except intersect having limit returning`.split(/\s+/));
const isCall = (prev) => prev && (prev.type === "word" || prev.type === "quoted") && !NOT_FUNCTIONS.has(prev.text.toLowerCase());

/** Splits SQL into tokens: { type: word|string|quoted|number|comment|op|punct, text }. */
export function tokenize(sql) {
  const tokens = [];
  const s = String(sql);
  let i = 0;
  const take = (type, re) => {
    re.lastIndex = i;
    const m = re.exec(s);
    if (!m || m.index !== i) return false;
    tokens.push({ type, text: m[0] });
    i += m[0].length;
    return true;
  };
  while (i < s.length) {
    if (/\s/.test(s[i])) { i++; continue; }
    if (take("comment", /--[^\n]*|#[^\n]*|\/\*[\s\S]*?(\*\/|$)/y)) continue;
    if (take("string", /[NnEeBbXx]?'(?:[^']|'')*'?/y)) continue;
    if (take("string", /\$([A-Za-z_]\w*)?\$[\s\S]*?\$\1\$/y)) continue; // PostgreSQL $$ … $$
    if (take("quoted", /"(?:[^"]|"")*"?|`(?:[^`]|``)*`?|\[[^\]]*\]?/y)) continue;
    if (take("number", /(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y)) continue;
    if (take("word", /[A-Za-z_\u00c0-\uffff][\w$\u00c0-\uffff]*|[@$]\w*|:(?!:)\w+|\?/y)) continue;
    if (take("op", /<=>|<>|<=|>=|!=|::|\|\||->>|->|=>|[-+*/%=<>!~^&|]/y)) continue;
    tokens.push({ type: "punct", text: s[i] });
    i++;
  }
  return tokens;
}

// The longest clause or join starting at token i, like "group by" or "left outer join"
function phraseAt(tokens, i, phrases) {
  for (const phrase of phrases) {
    const words = phrase.split(" ");
    if (words.every((w, k) => tokens[i + k]?.type === "word" && tokens[i + k].text.toLowerCase() === w)) return phrase;
  }
  return null;
}

const NO_SPACE_BEFORE = new Set([",", ")", ";", ".", "::", "]"]);
const NO_SPACE_AFTER = new Set(["(", ".", "::", "["]);

/** Formats SQL. Options: indent (default two spaces), upper (keywords in upper case, default true). */
export function formatSql(sql, { indent = "  ", upper = true } = {}) {
  const tokens = tokenize(sql);
  const lines = [];
  let line = "";
  let level = 0; // indentation of the current clause
  let clause = null;
  const stack = []; // open brackets: { sub: is it a subquery, level, clause }
  const inBrackets = () => stack.length && !stack[stack.length - 1].sub;
  const newline = (extra = 0) => {
    if (line.trim()) lines.push(line.replace(/\s+$/, ""));
    line = indent.repeat(Math.max(0, level + extra));
  };
  const write = (text, prev) => {
    const atStart = !line.trim();
    const space = !atStart && prev && !NO_SPACE_AFTER.has(prev.text) && !NO_SPACE_BEFORE.has(text);
    line += (space ? " " : "") + text;
  };
  const kw = (t) => (t.type === "word" && KEYWORDS.has(t.text.toLowerCase()) ? (upper ? t.text.toUpperCase() : t.text.toLowerCase()) : t.text);

  let prev = null;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const phrase = !inBrackets() && t.type === "word" ? phraseAt(tokens, i, CLAUSES) : null;
    const join = !inBrackets() && t.type === "word" ? phraseAt(tokens, i, JOINS) : null;
    if (phrase) {
      const n = phrase.split(" ").length;
      const text = tokens.slice(i, i + n).map(kw).join(" ");
      newline();
      write(text, null);
      clause = phrase;
      if (!INLINE.has(phrase)) newline(1);
      i += n - 1;
      prev = { text };
      continue;
    }
    if (join) {
      const n = join.split(" ").length;
      newline(1);
      write(tokens.slice(i, i + n).map(kw).join(" "), null);
      i += n - 1;
      prev = { text: "join" };
      continue;
    }
    if (t.type === "comment") {
      if (t.text.startsWith("--") || t.text.startsWith("#")) { write(t.text, prev); newline(clause && !INLINE.has(clause) ? 1 : 0); prev = null; continue; }
      write(t.text, prev);
      prev = t;
      continue;
    }
    if (t.text === "(") {
      const next = tokens[i + 1];
      const sub = next && next.type === "word" && /^(select|with)$/i.test(next.text);
      // no space between a function name and its bracket: count(*), but IN (…), VALUES (…)
      line += (line.trim() && !isCall(prev) && !NO_SPACE_AFTER.has(prev?.text) ? " " : "") + "(";
      stack.push({ sub, level, clause });
      if (sub) { level += 2; clause = null; }
      prev = t;
      continue;
    }
    if (t.text === ")") {
      const open = stack.pop();
      if (open?.sub) { level = open.level; clause = open.clause; newline(1); }
      line += ")";
      prev = t;
      continue;
    }
    if (t.text === ",") {
      line += ",";
      if (!inBrackets() && LISTS.has(clause)) newline(1);
      prev = t;
      continue;
    }
    if (t.text === ";") {
      line += ";";
      newline();
      lines.push("");
      level = 0; clause = null; stack.length = 0;
      prev = null;
      continue;
    }
    if (!inBrackets() && t.type === "word" && /^(and|or)$/i.test(t.text) && clause && /where|having/.test(clause)) {
      newline(1);
      write(kw(t), null);
      prev = t;
      continue;
    }
    write(kw(t), prev);
    prev = t;
  }
  newline();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  return lines.join("\n") + "\n";
}

/** Everything on one line, keeping comments safe (line comments become block comments). */
export function minifySql(sql) {
  let out = "", prev = null;
  for (const t of tokenize(sql)) {
    const text = t.type === "comment" && !t.text.startsWith("/*") ? `/* ${t.text.replace(/^(--|#)\s?/, "")} */` : t.text;
    const call = t.text === "(" && isCall(prev);
    const space = prev && !NO_SPACE_AFTER.has(prev.text) && !NO_SPACE_BEFORE.has(t.text) && !call;
    out += (space ? " " : "") + text;
    prev = t;
  }
  return out;
}
