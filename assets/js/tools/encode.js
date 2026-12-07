import { $, setStatus, copyButton, takeHandoff } from "../ui.js";
import { encodeBase64, encodeBase64Url, decodeBase64, encodeUrl, decodeUrl, encodeHtml, decodeHtml } from "../lib/encode.js";

const CODECS = {
  base64: [encodeBase64, decodeBase64, "Base64"],
  base64url: [encodeBase64Url, decodeBase64, "Base64URL"],
  url: [encodeUrl, decodeUrl, "URL encoding"],
  html: [encodeHtml, decodeHtml, "HTML entities"],
};
let mode = "base64";

function run(direction) {
  const [encode, decode, name] = CODECS[mode];
  try {
    $("#output").value = direction === "encode" ? encode($("#input").value) : decode($("#input").value);
    setStatus($("#status"), `✓ ${direction === "encode" ? "Encoded" : "Decoded"} (${name})`, "ok");
  } catch (e) {
    $("#output").value = "";
    setStatus($("#status"), e.message, "error");
  }
}

for (const button of document.querySelectorAll("#modes button")) {
  button.addEventListener("click", () => {
    mode = button.dataset.mode;
    document.querySelectorAll("#modes button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    setStatus($("#status"), "");
  });
}
$("#encode").addEventListener("click", () => run("encode"));
$("#decode").addEventListener("click", () => run("decode"));
$("#swap").addEventListener("click", () => { $("#input").value = $("#output").value; $("#output").value = ""; });
$("#actions").append(copyButton(() => $("#output").value));

const handoff = takeHandoff("encode"); // from "Paste anything" on the home page
if (handoff) {
  document.querySelector(`#modes [data-mode="${handoff.options.mode || "base64"}"]`)?.click();
  $("#input").value = handoff.text.trim();
  run(handoff.options.action === "decode" ? "decode" : "encode");
}
