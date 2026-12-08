import { $, el, setStatus, download, filePicker, formatBytes } from "../ui.js";
import { readMsg, buildEmailDocument } from "../lib/email.js";

const STYLESHEET = new URL("../../css/email-print.css", import.meta.url).href;
const frame = $("#preview");
let imageUrls = [];

function reset() {
  imageUrls.forEach((url) => URL.revokeObjectURL(url));
  imageUrls = [];
}

function showAttachments(email) {
  const visible = email.attachments.filter((a) => !a.hidden);
  $("#attachments-panel").hidden = !visible.length;
  $("#attachments").replaceChildren(...visible.map((a) => {
    const item = el("li", {}, el("span", { class: "name" }, a.name), el("span", { class: "hint" }, a.embedded ? "attached email" : formatBytes(a.size)));
    if (!a.embedded) {
      const save = el("button", { type: "button", "aria-label": `Save ${a.name}` }, "Save");
      save.addEventListener("click", () => download(new Blob([a.bytes()], { type: a.mime || "application/octet-stream" }), a.name));
      item.append(save);
    }
    return item;
  }));
}

function open(file, buffer) {
  reset();
  let email;
  try {
    email = readMsg(buffer);
  } catch (e) {
    setStatus($("#status"), e.message, "error");
    $("#actions").hidden = $("#preview-panel").hidden = $("#attachments-panel").hidden = true;
    return;
  }
  // inline images (cid:) come from the email's own attachments, as local blob: URLs
  const byContentId = new Map(email.attachments.filter((a) => a.contentId).map((a) => [a.contentId, a]));
  const imageUrl = (cid) => {
    const a = byContentId.get(cid);
    if (!a) return null;
    const url = URL.createObjectURL(new Blob([a.bytes()], { type: a.mime || "image/png" }));
    imageUrls.push(url);
    return url;
  };
  const dateText = email.date ? email.date.toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" }) : "";
  const { html, remoteImages } = buildEmailDocument(email, { stylesheet: STYLESHEET, imageUrl, dateText });

  frame.addEventListener("load", () => {
    // grow the frame to fit the email, so the page scrolls instead of the frame
    frame.style.height = `${Math.max(200, frame.contentDocument.documentElement.scrollHeight + 8)}px`;
  }, { once: true });
  frame.srcdoc = html;

  const notes = [`${file.name} (${formatBytes(file.size)})`];
  if (remoteImages) notes.push(`${remoteImages} remote image${remoteImages === 1 ? "" : "s"} blocked`);
  setStatus($("#status"), `✓ ${notes.join(" · ")}`, "ok");
  $("#actions").hidden = $("#preview-panel").hidden = false;
  showAttachments(email);
}

filePicker($("#drop"), $("#file"), async ([file]) => {
  if (!file) return;
  if (!/\.msg$/i.test(file.name)) {
    setStatus($("#status"), `${file.name} isn't a .msg file. Save the email from Outlook with File → Save As → Outlook Message Format.`, "error");
    return;
  }
  open(file, await file.arrayBuffer());
});

// The browser's own print window turns the email into a PDF ("Save as PDF");
// its suggested file name is the email's subject, set as the document title
$("#save-pdf").addEventListener("click", () => frame.contentWindow.print());
