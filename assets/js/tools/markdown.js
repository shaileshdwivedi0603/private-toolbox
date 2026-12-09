import { $, el, copyButton, debounce, takeHandoff } from "../ui.js";
import { parseMarkdown, render, toHtml } from "../lib/markdown.js";

const EXAMPLE = `# Release notes

Version **2.1** adds *offline* support and fixes ~~two~~ three bugs.

## What changed

- [x] Works without a connection
- [ ] Dark mode for the settings page
- Faster start-up:
  1. Caches the files
  2. Loads tools on demand

| Tool | Status | Users |
|:-----|:------:|------:|
| JSON | Stable | 1,204 |
| Cron | Beta   |   318 |

> Nothing you type is sent anywhere.

\`\`\`sql
SELECT id, name FROM tools WHERE stable = true;
\`\`\`

Read more at https://example.com or [the docs](https://example.com/docs "Docs").
`;

function update() {
  const tree = parseMarkdown($("#input").value);
  $("#preview").replaceChildren(...render(tree, el).flat(Infinity));
}

$("#input").value = EXAMPLE;
$("#input").addEventListener("input", debounce(update, 120));
$("#actions").append(copyButton(() => toHtml(parseMarkdown($("#input").value)), "Copy HTML"));
const handoff = takeHandoff("markdown"); // from "Paste anything" on the home page
if (handoff) $("#input").value = handoff.text;
update();
