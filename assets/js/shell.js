// Draws the parts every page shares: header, footer, the right-hand rail and the
// reserved banner slot. Pages set data-root on <body> ("./", "../" or "../../")
// so links work on any host and under any folder.
import { SITE, TOOLS, CATEGORIES } from "./registry.js";
import { el } from "./ui.js";
import { addRecent } from "./recent.js";
import { networkMeter } from "./netmeter.js";
import { installButton } from "./install.js";
import { logoMark } from "./logo.js";

const root = document.body.dataset.root || "./";
const currentSlug = document.body.dataset.tool || "";
if (TOOLS.some((t) => t.slug === currentSlug)) addRecent(currentSlug);

function header() {
  const toggle = el("button", { type: "button", class: "theme-toggle", "aria-label": "Switch light or dark theme" }, "◐");
  toggle.addEventListener("click", () => {
    const dark = getComputedStyle(document.documentElement).colorScheme === "dark";
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) { /* not saved; still switches */ }
  });
  // In the installed app there's no browser Back button, so the header gets
  // its own. CSS shows it only in app mode (display-mode: standalone).
  const back = el("button", { type: "button", class: "app-back", "aria-label": "Back", title: "Back" }, "←");
  back.addEventListener("click", () => {
    if (history.length > 1) history.back();
    else location.href = root; // opened straight onto this page: go home instead
  });
  const isHome = root === "./";
  const install = installButton();
  const here = (path) => (location.pathname.endsWith(path) ? "page" : null);
  // Phones: the links fold into a menu; the network counter stays visible
  const menu = el("button", { type: "button", class: "menu-button", "aria-label": "Menu", "aria-expanded": "false", "aria-controls": "site-nav" }, "☰");
  const header = el("header", { class: "site-header" },
    el("a", { class: "skip-link", href: "#main" }, "Skip to content"),
    el("div", { class: "inner" },
      isHome ? null : back,
      el("a", { class: "brand", href: root, "aria-label": SITE.name }, el("span", { class: "brand-mark", "aria-hidden": "true" }, logoMark({ size: 19 })),
        el("span", { class: "brand-name", "aria-hidden": "true" }, SITE.name), el("span", { class: "brand-short", "aria-hidden": "true" }, "Offgrid")),
      el("span", { class: "mobile-meter" }, networkMeter(`${root}privacy/#verify`)),
      menu,
      el("nav", { class: "header-nav", id: "site-nav", "aria-label": "Site" },
        networkMeter(`${root}privacy/#verify`),
        el("a", { href: root, "aria-current": isHome ? "page" : null }, "All tools"),
        el("a", { href: `${root}help/`, "aria-current": here("/help/") }, "Help"),
        el("a", { href: `${root}privacy/`, "aria-current": here("/privacy/") }, "Privacy"),
        el("a", { href: `${root}feedback/`, "aria-current": here("/feedback/") }, "Feedback"),
        install.button,
        toggle)),
    install.help);
  menu.addEventListener("click", () => {
    const open = header.classList.toggle("open");
    menu.setAttribute("aria-expanded", String(open));
    menu.textContent = open ? "✕" : "☰";
  });
  return header;
}

function footer() {
  return el("footer", { class: "site-footer" },
    el("div", { class: "inner" },
      el("p", {}, "Everything runs in your browser. Nothing you type or open is uploaded, stored or tracked. ",
        el("a", { href: `${root}privacy/` }, "How this is enforced"), "."),
      el("p", {}, `© ${new Date().getFullYear()} `, el("a", { href: SITE.authorUrl, rel: "noopener" }, SITE.author),
        " · Free to use, no sign-up · ", el("a", { href: SITE.sourceUrl, rel: "noopener" }, "Open source (MIT)"),
        " · ", el("a", { href: `${root}help/` }, "Help"),
        " · ", el("a", { href: `${root}feedback/` }, "Feedback"))));
}

// Phase 1: the slots hold our own content. Their size is fixed in CSS so real
// ad units can replace this later without shifting the page.
function bannerSlot() {
  return el("div", { class: "slot", "data-slot": "banner" },
    el("span", {}, "✅ Free forever · no ads · no tracking · no sign-up"),
    el("a", { href: root }, `Browse all ${TOOLS.length} tools`),
    el("a", { href: `${root}feedback/` }, "💬 Suggest a tool"),
    el("a", { href: SITE.authorUrl, rel: "noopener" }, `Made by ${SITE.author}`));
}

function railSlots() {
  const tool = TOOLS.find((t) => t.slug === currentSlug);
  const related = TOOLS.filter((t) => t.slug !== currentSlug && (!tool || t.category === tool.category));
  return [
    el("div", { class: "slot slot-rail", "data-slot": "rail" },
      el("h3", {}, "🔒 Your data stays here"),
      el("p", {}, "This tool runs entirely in your browser. The page's security policy blocks it from sending anything over the network."),
      el("ul", { class: "rail-points" },
        el("li", {}, "✓ Nothing uploaded or stored"),
        el("li", {}, "✓ Works offline once loaded"),
        el("li", {}, "✓ No sign-up, ads or tracking")),
      el("p", {}, el("a", { href: `${root}privacy/` }, "Read how it works →"))),
    el("div", { class: "slot" },
      el("h3", {}, tool ? `More ${CATEGORIES.find((c) => c[0] === tool.category)[1]} tools` : "Tools"),
      el("ul", {}, ...related.map((t) => el("li", {}, el("a", { href: `${root}tools/${t.slug}/` }, `${t.icon} ${t.name}`))))),
  ];
}

function mount(id, node) {
  const target = document.getElementById(id);
  if (target) target.replaceWith(node);
}

mount("site-header", header());
mount("site-footer", footer());

// A clear way back to the catalogue above every page's title (except home)
const heading = document.querySelector("main h1");
if (heading && root !== "./") {
  const tool = TOOLS.find((t) => t.slug === currentSlug);
  const category = tool && CATEGORIES.find((c) => c[0] === tool.category)[1];
  heading.before(el("nav", { class: "crumbs", "aria-label": "Breadcrumb" },
    el("a", { href: root }, "← All tools"), category ? el("span", {}, ` / ${category}`) : null));
  if (tool) heading.prepend(el("span", { class: "title-icon", "aria-hidden": "true" }, tool.icon));
  if (document.getElementById("how-to-use")) {
    document.querySelector(".crumbs").append(el("a", { class: "help-jump", href: "#how-to-use" }, "How to use ↓"));
  }
}

// "Try it" buttons in the help fill the tool with an example (and press a
// button if the example says so). Several targets are separated by | and
// their values by a line "~~~".
document.addEventListener("click", (e) => {
  const button = e.target.closest("[data-try-target]");
  if (!button) return;
  const targets = button.dataset.tryTarget.split("|").map((s) => document.querySelector(s));
  const values = button.dataset.tryValue.split("\n~~~\n");
  targets.forEach((target, i) => {
    if (!target) return;
    target.value = values[i] ?? "";
    target.dispatchEvent(new Event("input", { bubbles: true }));
  });
  if (button.dataset.tryThen) document.querySelector(button.dataset.tryThen)?.click();
  targets[0]?.scrollIntoView({ behavior: "smooth", block: "center" });
  targets[0]?.focus({ preventScroll: true });
});
const banner = document.getElementById("slot-banner");
if (banner) banner.append(bannerSlot());
const rail = document.getElementById("rail");
if (rail) {
  rail.append(...railSlots());
  rail.closest(".layout")?.classList.add("has-rail");
}

// Offline support and "Install app": the service worker keeps a copy of the
// site's own files in this browser (never anything typed or opened)
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(`${root}sw.js`).catch(() => { /* the site still works online */ });
}

// Ctrl/Cmd+K or "/" jumps to the tool search on the home page
document.addEventListener("keydown", (e) => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
  if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
    const search = document.getElementById("search");
    e.preventDefault();
    if (search) search.focus();
    else location.href = `${root}#search`;
  }
});
