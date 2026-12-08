// Runs first on every page, as a normal (blocking) script in <head>.
(function () {
  // Apply the saved light/dark choice before the page is drawn, so there is no flash
  try {
    var saved = localStorage.getItem("theme");
    if (saved === "light" || saved === "dark") document.documentElement.dataset.theme = saved;
  } catch (e) {
    // storage can be blocked (private mode); the OS preference still applies
  }

  // Record anything the Content-Security-Policy blocks. The automated tests read
  // this to prove that no page tries to load or send anything it shouldn't.
  window.__cspViolations = [];
  document.addEventListener("securitypolicyviolation", function (e) {
    window.__cspViolations.push(e.violatedDirective + " " + (e.blockedURI || "") +
      (e.sourceFile ? " at " + e.sourceFile.split("/").slice(-2).join("/") + ":" + e.lineNumber : "") +
      (e.sample ? " [" + e.sample + "]" : ""));
  });
  // Same for uncaught errors, so the tests can check every page loads cleanly
  window.__errors = [];
  window.addEventListener("error", function (e) { window.__errors.push(e.message); });
  window.addEventListener("unhandledrejection", function (e) { window.__errors.push(String(e.reason)); });
})();
