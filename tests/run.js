// Runs every test and writes the result into the page. The page title becomes
// "PASS n/n" or "FAIL x/n", which scripts/run_tests.py reads from headless Edge.
import { tests as unitTests } from "./unit.js";
import { tests as pageTests } from "./pages.js";

const out = document.getElementById("results");
const lines = [];
let passed = 0;
// ?only=text runs just the tests whose names contain it (for debugging)
const only = new URLSearchParams(location.search).get("only");
const all = [...unitTests, ...pageTests].filter((t) => !only || t.name.includes(only));
for (const { name, fn } of all) {
  try {
    await fn();
    passed++;
    lines.push(`ok    ${name}`);
  } catch (e) {
    lines.push(`FAIL  ${name}\n      ${e.message}`);
  }
}
const violations = window.__cspViolations || [];
if (violations.length) lines.push(`FAIL  CSP violations on the test page: ${violations.join("; ")}`);
const ok = passed === all.length && !violations.length;
lines.push("", `${passed}/${all.length} passed`);
out.textContent = lines.join("\n");
document.title = `${ok ? "PASS" : "FAIL"} ${passed}/${all.length}`;

// Report back to the local test server (scripts/run_tests.py). An iframe
// navigation is used because the page's policy blocks fetch (connect-src 'none').
const report = document.createElement("iframe");
report.hidden = true;
report.src = `/__results?verdict=${encodeURIComponent(document.title)}&text=${encodeURIComponent(out.textContent)}`;
document.body.append(report);
