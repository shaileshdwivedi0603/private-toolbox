// Live proof of the privacy promise, shown in the header: how many network
// requests this page has made since it finished loading, and how many the
// Content-Security-Policy blocked. Uses the browser's own Resource Timing
// records, so it counts every request the page makes, not just ones we track.
import { el } from "./ui.js";

export function networkMeter(privacyUrl) {
  const label = el("span", {}, "…");
  const badge = el("a", { class: "privacy-badge", href: privacyUrl, "aria-live": "polite" }, "🔒 ", label);
  const sent = [];
  let loadedAt = Infinity;

  function update() {
    const blocked = (window.__cspViolations || []).length;
    label.textContent = `${sent.length} sent · ${blocked} blocked`;
    badge.classList.toggle("warn", sent.length > 0 || blocked > 0);
    badge.title = sent.length
      ? `Requests since this page loaded:\n${sent.join("\n")}`
      : "Network requests made by this page since it loaded. Your data is never sent: the page's security policy blocks it.";
  }

  function start() {
    loadedAt = performance.now();
    update();
  }

  if ("PerformanceObserver" in window) {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.startTime >= loadedAt) sent.push(entry.name);
      }
      update();
    }).observe({ type: "resource", buffered: false });
  }
  document.addEventListener("securitypolicyviolation", () => setTimeout(update));
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start);
  return badge;
}
