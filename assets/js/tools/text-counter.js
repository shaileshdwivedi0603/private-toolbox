import { $, el, debounce } from "../ui.js";
import { countText, topWords, smsParts, graphemes } from "../lib/text.js";

// Common limits, in characters
const LIMITS = [
  ["X (Twitter) post", 280], ["Page title (search results)", 60], ["Meta description (search results)", 160],
  ["Instagram caption", 2200], ["LinkedIn post", 3000], ["YouTube title", 100],
];

const minutes = (s) => (s < 60 ? `${s} sec` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} sec` : ""}`);
const n = (x) => x.toLocaleString();

function update() {
  const text = $("#input").value;
  const c = countText(text);
  const stats = [
    ["Words", n(c.words)], ["Characters", n(c.characters)], ["Without spaces", n(c.charactersNoSpaces)],
    ["Sentences", n(c.sentences)], ["Paragraphs", n(c.paragraphs)], ["Lines", n(c.lines)],
    ["Reading time", minutes(c.readingSeconds)], ["Speaking time", minutes(c.speakingSeconds)], ["Size (UTF-8)", `${n(c.bytes)} bytes`],
  ];
  $("#stats").replaceChildren(...stats.map(([label, value]) => el("div", { class: "card stat" }, el("strong", {}, value), el("span", {}, label))));

  const sms = smsParts(text);
  const length = graphemes(text);
  $("#limits").replaceChildren(el("table", { class: "data" },
    el("thead", {}, el("tr", {}, el("th", {}, "Where"), el("th", {}, "Limit"), el("th", {}, "Used"))),
    el("tbody", {},
      ...LIMITS.map(([where, limit]) => el("tr", {}, el("td", {}, where), el("td", {}, n(limit)),
        el("td", {}, el("span", { class: `badge ${length > limit ? "error" : "ok"}` }, length > limit ? `${n(length - limit)} over` : `${n(limit - length)} left`)))),
      el("tr", {}, el("td", {}, `SMS (${sms.encoding})`), el("td", {}, `${sms.perMessage} per message`),
        el("td", {}, sms.messages <= 1 ? `${sms.messages} message` : `${sms.messages} messages (sent as one long SMS)`)))));

  const top = topWords(text, 10);
  $("#top").replaceChildren(top.length
    ? el("ol", { class: "top-words" }, ...top.map(([w, count]) => el("li", {}, el("strong", {}, w), ` × ${count}`)))
    : el("p", { class: "hint" }, "Common words like “the” and “and” are left out."));
}

$("#input").addEventListener("input", debounce(update, 80));
update();
