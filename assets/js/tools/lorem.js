import { $, setStatus, copyButton } from "../ui.js";
import { lorem, countText } from "../lib/text.js";

function generate() {
  try {
    const count = Number($("#count").value);
    let text = lorem(count, $("#unit").value, { classicStart: $("#classic").checked });
    if ($("#html").checked) text = text.split("\n\n").map((p) => `<p>${p}</p>`).join("\n");
    $("#output").value = text;
    const c = countText(text);
    setStatus($("#stats"), `${c.words.toLocaleString()} words · ${c.characters.toLocaleString()} characters`);
  } catch (e) {
    setStatus($("#stats"), e.message, "error");
  }
}

for (const id of ["#count", "#unit", "#classic", "#html"]) $(id).addEventListener("change", generate);
$("#generate").addEventListener("click", generate);
$("#output-actions").append(copyButton(() => $("#output").value));
generate();
