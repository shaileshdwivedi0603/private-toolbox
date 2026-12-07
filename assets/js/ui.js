// Small DOM helpers shared by the tools. No framework: plain DOM, built from
// text nodes only (never parsed as markup), so user text is never treated as HTML.

export const $ = (selector, scope = document) => scope.querySelector(selector);

// el("a", { href: "/" }, "text", childNode) -> <a href="/">text…</a>
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value == null) continue;
    if (key === "class") node.className = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : String(child));
  }
  return node;
}

export function setStatus(node, message, kind = "") {
  node.textContent = message;
  node.className = `status ${kind}`.trim();
}

export function debounce(fn, ms = 200) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

// A "Copy" button that copies whatever getText() returns
export function copyButton(getText, label = "Copy") {
  const button = el("button", { type: "button", class: "copy" }, label);
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(getText());
      button.textContent = "Copied ✓";
    } catch (e) {
      button.textContent = "Copy failed";
    }
    setTimeout(() => (button.textContent = label), 1500);
  });
  return button;
}

// Saves a Blob as a file. The data goes straight from memory to the user's
// downloads folder; nothing is sent anywhere.
export function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = el("a", { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024, i = 0;
  while (value >= 1024 && i < units.length - 1) { value /= 1024; i++; }
  return `${value.toFixed(value < 10 ? 2 : 1)} ${units[i]}`;
}

// Turns a drop area plus a hidden <input type=file> into one file picker
export function filePicker(zone, input, onFiles) {
  zone.addEventListener("click", () => input.click());
  zone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); }
  });
  input.addEventListener("change", () => { onFiles([...input.files]); input.value = ""; });
  zone.addEventListener("dragover", (e) => { e.preventDefault(); zone.classList.add("over"); });
  zone.addEventListener("dragleave", () => zone.classList.remove("over"));
  zone.addEventListener("drop", (e) => {
    e.preventDefault();
    zone.classList.remove("over");
    onFiles([...e.dataTransfer.files]);
  });
}

// "Paste anything" on the home page hands text to a tool through this tab's
// sessionStorage (kept in this tab only, never sent anywhere). The tool takes
// it on load and the entry is deleted immediately, whichever tool opens.
const HANDOFF_KEY = "handoff";

export function handOff(slug, text, options = {}) {
  try {
    sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({ slug, text, options }));
    return true;
  } catch (e) {
    return false; // storage blocked: the tool simply opens empty
  }
}

export function takeHandoff(slug) {
  try {
    const raw = sessionStorage.getItem(HANDOFF_KEY);
    sessionStorage.removeItem(HANDOFF_KEY);
    const handoff = raw && JSON.parse(raw);
    return handoff && handoff.slug === slug && typeof handoff.text === "string" ? handoff : null;
  } catch (e) {
    return null;
  }
}

// A two-column table of [label, value] rows; values can be strings or nodes
export function kvTable(rows) {
  return el("table", { class: "kv" },
    el("tbody", {}, ...rows.map(([k, v, mono]) =>
      el("tr", {}, el("th", { scope: "row" }, k), el("td", { class: mono ? "mono" : "" }, v)))));
}
