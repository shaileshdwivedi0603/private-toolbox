// Service worker: keeps a copy of the site's own pages and code in this
// browser, so the tools also work offline and the site can be installed as an app.
// It only ever stores the site's files, never anything a person types or opens.
//
// Strategy: network first (online, you always get the latest version), with the
// saved copy as the fallback when offline. The file list and version below are
// written by scripts/update_sw.py; check_site.py fails if they're out of date.

// <precache>
const VERSION = "6d6300abe7ca";
const FILES = [
  "./",
  "manifest.webmanifest",
  "feedback/",
  "privacy/",
  "tools/base/",
  "tools/burn-rate/",
  "tools/case/",
  "tools/cidr/",
  "tools/color/",
  "tools/cron/",
  "tools/csv/",
  "tools/csv-viewer/",
  "tools/diff/",
  "tools/encode/",
  "tools/hash/",
  "tools/headers/",
  "tools/http-ports/",
  "tools/image/",
  "tools/json/",
  "tools/jwt/",
  "tools/k8s/",
  "tools/lorem/",
  "tools/markdown-table/",
  "tools/msg/",
  "tools/password/",
  "tools/pdf/",
  "tools/qr/",
  "tools/regex/",
  "tools/slo/",
  "tools/text-counter/",
  "tools/timestamp/",
  "tools/units/",
  "tools/uuid/",
  "assets/css/email-print.css",
  "assets/css/site.css",
  "assets/icons/favicon-32.png",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/icons/icon-maskable-512.png",
  "assets/icons/logo.svg",
  "assets/js/feedback.js",
  "assets/js/home.js",
  "assets/js/install.js",
  "assets/js/lib/base.js",
  "assets/js/lib/cidr.js",
  "assets/js/lib/color.js",
  "assets/js/lib/cron.js",
  "assets/js/lib/csv.js",
  "assets/js/lib/detect.js",
  "assets/js/lib/diff.js",
  "assets/js/lib/email.js",
  "assets/js/lib/encode.js",
  "assets/js/lib/headers.js",
  "assets/js/lib/ids.js",
  "assets/js/lib/jwt.js",
  "assets/js/lib/k8s.js",
  "assets/js/lib/mime.js",
  "assets/js/lib/pages.js",
  "assets/js/lib/passwords.js",
  "assets/js/lib/reference.js",
  "assets/js/lib/rtf.js",
  "assets/js/lib/slo.js",
  "assets/js/lib/text.js",
  "assets/js/lib/time.js",
  "assets/js/lib/units.js",
  "assets/js/logo.js",
  "assets/js/netmeter.js",
  "assets/js/recent.js",
  "assets/js/registry.js",
  "assets/js/shell.js",
  "assets/js/theme.js",
  "assets/js/tools/base.js",
  "assets/js/tools/burn-rate.js",
  "assets/js/tools/case.js",
  "assets/js/tools/cidr.js",
  "assets/js/tools/color.js",
  "assets/js/tools/cron.js",
  "assets/js/tools/csv-viewer.js",
  "assets/js/tools/csv.js",
  "assets/js/tools/diff.js",
  "assets/js/tools/encode.js",
  "assets/js/tools/hash.js",
  "assets/js/tools/headers.js",
  "assets/js/tools/http-ports.js",
  "assets/js/tools/image.js",
  "assets/js/tools/json.js",
  "assets/js/tools/jwt.js",
  "assets/js/tools/k8s.js",
  "assets/js/tools/lorem.js",
  "assets/js/tools/markdown-table.js",
  "assets/js/tools/msg.js",
  "assets/js/tools/password.js",
  "assets/js/tools/pdf.js",
  "assets/js/tools/qr.js",
  "assets/js/tools/regex.js",
  "assets/js/tools/slo.js",
  "assets/js/tools/text-counter.js",
  "assets/js/tools/timestamp.js",
  "assets/js/tools/units.js",
  "assets/js/tools/uuid.js",
  "assets/js/ui.js",
  "assets/js/workers/regex-worker.js",
  "assets/vendor/decompressrtf.LICENSE.txt",
  "assets/vendor/js-yaml.LICENSE.txt",
  "assets/vendor/js-yaml.min.js",
  "assets/vendor/msgreader.js",
  "assets/vendor/msgreader.LICENSE.txt",
  "assets/vendor/pdf-lib.LICENSE.txt",
  "assets/vendor/pdf-lib.min.js",
  "assets/vendor/qrcode-generator.LICENSE.txt",
  "assets/vendor/qrcode.js",
];
// </precache>

const CACHE = `toolbox-${VERSION}`;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  // remove copies from older versions
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("toolbox-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  // only this site's own files; never the test pages or anything else
  if (event.request.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/tests/") ||
      url.pathname.startsWith("/__")) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true })
        .then((saved) => saved || (event.request.mode === "navigate" ? caches.match("./") : Response.error()))));
});
