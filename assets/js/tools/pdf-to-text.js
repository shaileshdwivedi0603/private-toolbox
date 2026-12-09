import { $, el, setStatus, download, filePicker, formatBytes, copyButton } from "../ui.js";
import { openPdf } from "../pdfjs.js";

let name = "";

// Text items -> lines: PDF.js marks line ends (hasEOL); a jump in height also starts a new line
function pageText(items) {
  let out = "", lastY = null;
  for (const item of items) {
    if (!("str" in item)) continue;
    const y = item.transform[5];
    if (lastY !== null && Math.abs(y - lastY) > Math.max(2, (item.height || 10) * 0.6) && !out.endsWith("\n")) out += "\n";
    out += item.str + (item.hasEOL ? "\n" : "");
    lastY = y;
  }
  return out.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

filePicker($("#drop"), $("#file"), async ([file]) => {
  if (!file) return;
  $("#output").value = "";
  try {
    const pdf = await openPdf(file);
    name = file.name.replace(/\.pdf$/i, "");
    const pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      setStatus($("#status"), `Reading page ${n} of ${pdf.numPages}…`);
      const page = await pdf.getPage(n);
      pages.push(pageText((await page.getTextContent()).items));
      page.cleanup();
    }
    const marks = $("#marks").checked;
    $("#output").value = pages.map((t, i) => (marks ? `--- Page ${i + 1} ---\n${t}` : t)).join("\n\n");
    const chars = pages.join("").replace(/\s/g, "").length;
    const empty = pages.filter((t) => !t.trim()).length;
    if (!chars) {
      setStatus($("#status"), "No text found. This PDF is probably scanned pages (pictures of text). Reading those needs OCR, which isn't offered here because it would need a weaker security policy.", "warn");
    } else {
      setStatus($("#status"), `✓ ${pdf.numPages} page${pdf.numPages === 1 ? "" : "s"}, ${chars.toLocaleString()} characters${empty ? ` (${empty} page${empty === 1 ? " has" : "s have"} no text, probably scanned)` : ""} · ${formatBytes(file.size)}`, empty ? "warn" : "ok");
    }
  } catch (e) {
    setStatus($("#status"), e.message, "error");
  }
});

$("#output-actions").append(copyButton(() => $("#output").value), (() => {
  const b = el("button", { type: "button", class: "copy" }, "Download .txt");
  b.addEventListener("click", () => download(new Blob([$("#output").value], { type: "text/plain" }), `${name || "text"}.txt`));
  return b;
})());
