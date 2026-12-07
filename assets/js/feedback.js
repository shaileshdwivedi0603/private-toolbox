// Feedback page: shows the browser details a bug report can include, and copies
// exactly that text. Nothing from the tools, and nothing is ever sent.
import { $, copyButton } from "./ui.js";

const details = [
  `Browser: ${navigator.userAgent}`,
  `Screen: ${screen.width}×${screen.height}`,
  `Language: ${navigator.language}`,
].join("\n");

$("#details").textContent = details;
$("#details-actions").append(copyButton(() => details, "Copy browser details"));
