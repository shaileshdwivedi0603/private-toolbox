// Home page: the tool catalogue, grouped by category, with instant search.
import { TOOLS, CATEGORIES } from "./registry.js";
import { $, el } from "./ui.js";

const card = (t) => el("a", { class: "card", href: `tools/${t.slug}/` }, el("strong", {}, t.name), el("span", {}, t.description));

function render(query = "") {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (t) => words.every((w) => `${t.name} ${t.description} ${t.keywords}`.toLowerCase().includes(w));
  const sections = CATEGORIES.map(([key, label]) => {
    const tools = TOOLS.filter((t) => t.category === key && matches(t));
    return tools.length ? el("section", {}, el("h2", {}, label), el("div", { class: "cards" }, ...tools.map(card))) : null;
  }).filter(Boolean);
  $("#catalog").replaceChildren(...(sections.length ? sections : [el("p", { class: "empty" }, `No tool matches "${query}".`)]));
}

const search = $("#search");
search.addEventListener("input", () => render(search.value));
// Enter opens the first match
search.addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("#catalog .card")?.click();
});
render();
if (location.hash === "#search") search.focus();
