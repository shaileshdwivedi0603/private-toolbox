// Home page: popular and recently used tools, category chips, and the full
// catalogue with instant search.
import { TOOLS, CATEGORIES, POPULAR } from "./registry.js";
import { getRecent, clearRecent } from "./recent.js";
import { $, el } from "./ui.js";

const bySlug = Object.fromEntries(TOOLS.map((t) => [t.slug, t]));
const search = $("#search");
let category = "all";

const card = (t) => el("a", { class: "card", href: `tools/${t.slug}/` },
  el("span", { class: "card-icon", "aria-hidden": "true" }, t.icon),
  el("strong", {}, t.name), el("span", {}, t.description));

// Shortcuts (popular, recent): icon and name only; the description is the hover title
const shortcut = (t) => el("a", { class: "card shortcut", href: `tools/${t.slug}/`, title: t.description },
  el("span", { class: "card-icon", "aria-hidden": "true" }, t.icon), el("strong", {}, t.name));

function renderShortcuts() {
  const browsing = search.value.trim() || category !== "all";
  const recent = getRecent().map((s) => bySlug[s]).filter(Boolean);
  $("#recent").hidden = browsing || !recent.length;
  $("#recent-cards").replaceChildren(...recent.map(shortcut));
  $("#popular").hidden = browsing;
  $("#popular-cards").replaceChildren(...POPULAR.map((s) => bySlug[s]).filter(Boolean).map(shortcut));
}

function renderCatalog() {
  const query = search.value.trim();
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (t) => words.every((w) => `${t.name} ${t.description} ${t.keywords}`.toLowerCase().includes(w));
  const sections = CATEGORIES.filter(([key]) => category === "all" || key === category).map(([key, label]) => {
    const tools = TOOLS.filter((t) => t.category === key && matches(t));
    return tools.length ? el("section", {}, el("h2", {}, label), el("div", { class: "cards" }, ...tools.map(card))) : null;
  }).filter(Boolean);
  $("#catalog").replaceChildren(...(sections.length ? sections
    : [el("p", { class: "empty" }, query ? `No tool matches "${query}".` : "No tools in this category yet.")]));
}

function render() {
  renderShortcuts();
  renderCatalog();
}

// Category chips: "All" plus one per category, with how many tools each has
for (const [key, label] of [["all", "All"], ...CATEGORIES]) {
  const count = key === "all" ? TOOLS.length : TOOLS.filter((t) => t.category === key).length;
  const chip = el("button", { type: "button", class: "chip", "aria-pressed": String(key === category), "data-category": key },
    `${label} `, el("span", { class: "chip-count" }, count));
  chip.addEventListener("click", () => {
    category = key;
    document.querySelectorAll("#chips .chip").forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
    render();
  });
  $("#chips").append(chip);
}

$("#tool-count").textContent = TOOLS.length;
search.addEventListener("input", render);
// Enter opens the first matching tool
search.addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("#catalog .card")?.click();
});
$("#clear-recent").addEventListener("click", () => { clearRecent(); render(); });
render();
if (location.hash === "#search") search.focus();
