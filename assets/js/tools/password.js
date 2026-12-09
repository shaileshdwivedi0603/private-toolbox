import { $, setStatus, copyButton } from "../ui.js";
import { makePassword, makeSecret, alphabet, entropyBits, strength, crackTime } from "../lib/passwords.js";

const options = () => ({
  lower: $("#lower").checked, upper: $("#upper").checked, digits: $("#digits").checked,
  symbols: $("#symbols").checked, avoidAmbiguous: $("#ambiguous").checked,
});

function newPassword() {
  const length = Number($("#length").value);
  $("#length-value").textContent = length;
  try {
    const size = alphabet(options()).join("").length;
    $("#password").value = makePassword(length, options());
    const bits = entropyBits(length, size);
    const [label, level] = strength(bits);
    setStatus($("#strength"), `${label}: ${Math.round(bits)} bits of randomness. Guessing it would take ${crackTime(bits)} at 10 billion guesses a second.`, level);
  } catch (e) {
    $("#password").value = "";
    setStatus($("#strength"), e.message, "error");
  }
}

let format = "hex";
function newSecret() {
  $("#secret").value = makeSecret(Number($("#bytes").value), format);
}

for (const id of ["#lower", "#upper", "#digits", "#symbols", "#ambiguous"]) $(id).addEventListener("change", newPassword);
$("#length").addEventListener("input", newPassword);
$("#new").addEventListener("click", newPassword);
$("#password").after(copyButton(() => $("#password").value));
document.querySelectorAll("#format button").forEach((b) => b.addEventListener("click", () => {
  format = b.dataset.format;
  document.querySelectorAll("#format button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  newSecret();
}));
$("#bytes").addEventListener("change", newSecret);
$("#new-secret").addEventListener("click", newSecret);
$("#secret").after(copyButton(() => $("#secret").value));
newPassword();
newSecret();
