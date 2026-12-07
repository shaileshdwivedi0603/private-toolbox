// "Install app" button in the header. Chrome and Edge only show a small icon in
// the address bar, so the button makes installing visible:
// - where the browser offers its install prompt (beforeinstallprompt), it opens that;
// - elsewhere it shows short instructions for the browser's own menu;
// - inside the installed app (display-mode: standalone) it isn't shown at all.
import { el } from "./ui.js";

const inApp = () => matchMedia("(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)").matches;

export function installButton() {
  let deferred = null; // the browser's saved install prompt, once offered
  const help = el("div", { class: "install-help", role: "note", hidden: true },
    el("strong", {}, "Install this site as an app"),
    el("ul", {},
      el("li", {}, "Chrome or Edge on a computer: the install icon at the right of the address bar, or menu ⋮ → Install."),
      el("li", {}, "Chrome on Android: menu ⋮ → Install app (or Add to Home screen)."),
      el("li", {}, "Safari on iPhone or iPad: Share → Add to Home Screen."),
      el("li", {}, "Already installed? Open it from your Start menu, desktop or home screen.")),
    el("p", { class: "hint" }, "The app works offline and keeps the same privacy: nothing you enter leaves your device."));
  const button = el("button", { type: "button", class: "install-button", "aria-expanded": "false" }, "📥 Install app");

  button.addEventListener("click", async () => {
    if (deferred) {
      deferred.prompt();
      const { outcome } = await deferred.userChoice;
      deferred = null;
      if (outcome === "accepted") button.hidden = true;
      return;
    }
    help.hidden = !help.hidden;
    button.setAttribute("aria-expanded", String(!help.hidden));
  });

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // keep the prompt for our button instead of the mini-infobar
    deferred = e;
    help.hidden = true;
  });
  window.addEventListener("appinstalled", () => { button.hidden = true; help.hidden = true; });
  if (inApp()) button.hidden = true;
  return { button, help };
}
