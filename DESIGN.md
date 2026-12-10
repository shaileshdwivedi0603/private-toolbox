# The Offgrid Toolbox: Design

**Status:** built and tested (41 tools). Source public on GitHub under the MIT license. AWS deployment ready (template, deploy script, runbook); not yet deployed.

## 1. Goals

- Useful everyday and developer tools on one site, **free**, with **no sign-up and no payment details**.
- **No user data is stored or sent anywhere.** Every tool runs in the browser.
- The privacy promise is **provable**: enforced by the browser, checkable by anyone.
- Near-zero running cost, and nothing on a server to operate or secure.
- **Non-commercial at launch.** Ads are considered later only if the response justifies it, and only without breaking the promise (section 5).
- A portfolio piece that shows SRE judgement: security by default, tests, clear operations.

## 2. Architecture

A static site: plain HTML, CSS and JavaScript modules. **No backend and no build step.**

```mermaid
flowchart LR
    U((Visitor)) -- downloads pages once --> H[Static hosting<br/>S3 + CloudFront]
    U --> B[Browser tab]
    B -- runs --> T[Tool code<br/>assets/js]
    T -. "connect-src 'none'<br/>no network access" .-x N[(Internet)]
```

- Each tool is one page, `tools/<slug>/index.html`, plus one script, `assets/js/tools/<slug>.js`.
- Shared parts (header, footer, ad/support slots, related tools) are drawn by `assets/js/shell.js` from `assets/js/registry.js`, so adding a tool is one registry entry.
- Logic that can be wrong in subtle ways (cron, CIDR, diff, SLO maths, JWT, encodings, timestamps, page ranges) lives in `assets/js/lib/` as pure functions with unit tests.
- Email files are read into one common description of an email: Outlook .msg by the vendored msgreader library (`lib/email.js`), standard .eml by our own MIME reader (`lib/mime.js`: encoded headers, multipart bodies, base64 and quoted-printable, any character set the browser's TextDecoder knows, RFC 2231 file names, attached emails). The format is chosen from the file's first bytes, not its name. The same code then builds the printable page for both.
- Third-party libraries are copied into `assets/vendor/` with pinned versions and verified checksums, never loaded from a CDN.
- Work that could freeze the page runs in a Web Worker with a time limit (the regex tester). The worker is started once and reused, so normal use makes no network requests.

### Visible privacy features

- **Live network counter** (`assets/js/netmeter.js`): a `PerformanceObserver` on Resource Timing counts every request the page makes after its `load` event, and `securitypolicyviolation` events count what the policy blocked. It shows "0 sent · 0 blocked". To keep it at a true zero, nothing is fetched after load: the tab icon and the manifest's icons are embedded as `data:` URLs (`scripts/make_icons.py`), and the regex worker is reused. The one documented exception is restarting the regex worker after stopping a runaway pattern.
- **Paste anything** (`assets/js/lib/detect.js`): recognises JWTs, JSON, YAML, cron, IPv4/CIDR, Unix timestamps and ISO dates, availability targets, SHA hashes, links, Base64 and URL-encoded text. The chosen tool receives the text through this tab's `sessionStorage` and deletes the entry as soon as it reads it, so the text never appears in a URL or the history.
- **Offline and installable**: `manifest.webmanifest` and a service worker (`sw.js`). The worker caches only the site's own files (about 150 files, 3.6 MB; PDF.js is 1.7 MB of that), network first so online visitors always get the latest version. `scripts/update_sw.py` writes its file list and a content-hash version; `check_site.py` fails if they're stale. Verified by loading the site, stopping the server completely, and opening a tool page, which still worked.

## 3. Security model

Every page carries the same policy, in a `<meta>` tag (checked by `scripts/check_site.py`):

| Directive | Value | Why |
|---|---|---|
| `connect-src` | `'none'` | **No fetch, XHR, WebSocket or beacon at all: user data physically can't be sent** |
| `script-src` | `'self'` | Only our own files; no inline or third-party scripts |
| `style-src` | `'self'` | No inline styles |
| `img-src` | `'self' data: blob:` | Previews of local images and generated QR codes |
| `worker-src` | `'self' blob:` | The regex worker and the offline service worker |
| `manifest-src` | `'self'` | The app manifest, for "Install" |
| `form-action`, `base-uri` | `'none'` | No form posts; no base-URL hijacking |
| `default-src` | `'none'` | Everything else is blocked |

Other rules:
- The DOM is built from text nodes only (no `innerHTML`), so pasted text is never treated as HTML. `check_site.py` rejects `innerHTML`, `eval(`, `fetch(` and other network APIs in our own code.
- Only two things are stored, both in the visitor's own `localStorage`: the light/dark theme choice and the slugs of up to 6 recently used tools (`assets/js/recent.js`). Nothing a person types or opens is stored. No cookies, analytics or third-party requests. The "Paste anything" hand-off uses `sessionStorage` for a moment and is deleted on arrival; the service worker caches only the site's own files.
- **One documented exception:** the Email to PDF page (`tools/msg/`, for Outlook .msg and standard .eml emails) adds `'unsafe-inline'` to `style-src` only, because HTML emails lay themselves out with inline styles. It's low risk: styles can't run code, and with `connect-src 'none'` and `img-src 'self' data: blob:` a style can't send anything anywhere. `check_site.py` allows exactly this difference on exactly this page. The email is shown in a frame sandboxed without `allow-scripts`; before display its scripts, event attributes (stripped before parsing, so even the parser's policy check never fires), forms and `javascript:` links are removed, remote images are removed and counted, and inline `cid:` images point to local `blob:` copies of its own attachments.
- The service worker (`sw.js`) is the only code that calls `fetch`, and only for the site's own files. It runs outside the pages, so the pages' `connect-src 'none'` still applies to everything a tool does.
- The hosting will add headers that can't go in a `<meta>` tag: `frame-ancestors 'none'`, HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` and a restrictive `Permissions-Policy`. `scripts/serve.py` sends the same set locally (`headers_for`), and `run_tests.py` checks it. Two path rules the hosting must copy:
  - **Worker scripts** (`/assets/js/workers/*`) get `Content-Security-Policy: default-src 'none'`. A dedicated worker loaded from a URL doesn't inherit the page's `<meta>` policy; it is governed only by the headers sent with its own script. Without this header a worker could make network requests that the page's counter can't see.
  - **The QR Code Reader** (`/tools/qr-reader/`) gets `Permissions-Policy: camera=(self)`; every other page gets `camera=()`. The browser still asks the visitor before the camera turns on. (`serve.py` also allows it on the test page, for the fake-camera test.)
- **PDF.js runs in the page, not in a worker** (`assets/js/pdfjs.js`): its engine is imported as a module and handed to PDF.js as `globalThis.pdfjsWorker`, so the page's policy, including `connect-src 'none'`, applies to everything it does and the counter sees it. Both files are static imports, so they load with the page. No font, CMap or WebAssembly URLs are configured: PDF.js 6 generates no code (no `eval`), and the rare JPEG 2000 and JBIG2 images, which it decodes with WebAssembly, simply aren't drawn. `script-src` stays `'self'` (no `'wasm-unsafe-eval'`) on every page. OCR was left out for the same reason: Tesseract.js only runs as WebAssembly.

## 4. Testing

| Check | What it proves |
|---|---|
| `scripts/check_site.py` | Every page has exactly the site policy, no inline code, no third-party references, no broken links, no network APIs in our code; the registry matches the files; the offline file list is current |
| `scripts/run_tests.py` → unit tests | The logic modules, including edge cases (Feb 29 and impossible cron schedules, /31 and /32 subnets, UTF-8 Base64, expired JWTs, what "Paste anything" must *not* match) |
| `scripts/run_tests.py` → page tests | Every page loads with **zero CSP violations and zero errors**, and each tool works when used: PDFs are really merged and split, an image is converted, QR files are generated, pasted text reaches the right tool, the offline copy is complete, a runaway regex is stopped. The network counter must read 0 after real use. |
| `scripts/run_tests.py` → top-level pages | The counter reads "0 sent · 0 blocked" on real top-level pages too (where browsers fetch icons and manifests, unlike in the iframe tests) |
| `tests/mobile.html` | Layouts at phone width (375 px) |

## 5. Funding: phased plan

The site's theme is fixed in every phase: **nothing you type or open is sent anywhere**, and the live counter on a tool reads "0 sent · 0 blocked".

| Phase | When | Earning | What goes in the reserved slots |
|---|---|---|---|
| **1 (now)** | Launch, and for as long as it takes to see how people use the site | **None.** The site is free and non-commercial: no ads, donations, sponsors or affiliate links | Our own content: the privacy explanation, related tools, links to the author |
| **2 (maybe)** | Only if the response justifies it, decided then | Google AdSense or similar, **only under the rules below** | Ad units |

The layout already reserves fixed-size slots, so ads in phase 2 would cause **no layout shift**:
- a **banner** below each tool (minimum height 90 px, for a 728×90 or responsive unit);
- a **rail** on wide screens (300 px wide, minimum height 250 px, for a 300×250 unit).

**Phase 2 rules, so the theme isn't compromised:**
1. **Tools are isolated before any ad goes live.** Each tool moves into an iframe served from a **separate subdomain** (for example `run.theoffgridtoolbox.com`) that keeps today's strict policy, including `connect-src 'none'`. The ads live only on the outer page. The two are different origins, so ad code cannot read anything in the tool frame, and the tool frame still cannot send anything.
2. **Prefer ads without tracking.** Try options that don't profile visitors first (for example EthicalAds); use Google AdSense or similar only if those don't work out, and then with non-personalised ads where possible.
3. **Say so first.** The privacy page, the home page and the footer currently say "no ads"; they are updated before ads appear, and the privacy page says exactly what the ad provider can see. A cookie-consent banner is added where the law requires it (EU/UK).
4. **The checks still pass:** `check_site.py` and the page tests keep enforcing the strict policy on every tool frame, and the counter inside a tool must still read 0 after real use.

Before earning any income, check the employer's policy on paid side projects.

## 6. Hosting and cost

Built on the portfolio site's AWS setup, in the same account (`infra/template.yaml`, deployed by `scripts/deploy.py`; runbook in `docs/Deployment_Guide.pdf`):

- A private S3 bucket (versioned, encrypted, no public access) read only by CloudFront through Origin Access Control.
- CloudFront with HTTPS, HTTP/2 and HTTP/3, and price class 200 (includes edges in India). A CloudFront Function maps `/tools/json/` to `index.html` and redirects `www.` to the bare domain.
- Three response-headers policies: the default one (HSTS, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `frame-ancestors 'none'`, `Permissions-Policy` with `camera=()`), one for `/assets/js/workers/*` with `Content-Security-Policy: default-src 'none'`, and one for `/tools/qr-reader/*` with `camera=(self)`. `scripts/test_deploy.py` checks that they match `serve.py`.
- Missing pages get `404.html` with a 404 status.
- Caching: CloudFront keeps files until the next deploy clears its cache; browsers revalidate pages, scripts and styles on every visit (file names aren't versioned, so a page and its scripts must not get out of step); images are kept for a day.
- No Lambda, no API, no database, no logs of visitors: nothing on AWS receives user input.

| Item | Estimated monthly cost |
|---|---|
| CloudFront | $0 within the always-free tier (1 TB transfer, 10M requests per month) |
| S3 storage (about 3.5 MB) | under $0.01 |
| Domain theoffgridtoolbox.com | registered at GoDaddy (yearly renewal there); DNS in Route 53: $0.50/month for the hosted zone |

Alternatives at $0: Cloudflare Pages (supports custom headers) or GitHub Pages (custom headers are limited, but the `<meta>` policy still applies).

## 7. Roadmap

- **Done (December 2026):** Priority 2 SRE tools (multi-format cron for Unix, Kubernetes, GitHub Actions, AWS EventBridge and Quartz; SLO burn-rate alerts; security headers checker; Kubernetes YAML checker; HTTP status codes and ports) and Batch A everyday tools (JSON ↔ CSV, CSV viewer, Markdown tables, UUID/ULID, passwords and secrets, word counter, case converter, lorem ipsum, number bases, units, colors and contrast). No new libraries and no policy changes.
- **Done (December 2026), Batch B:** organize PDF pages, PDF page numbers and watermark, images to PDF, XML formatter, SQL formatter, JSON ↔ TOML, JSONPath tester, JSON Schema validator, Markdown preview. All written for this site rather than taken from libraries: the common JSON Schema validators generate code at run time (blocked by `script-src 'self'`), and our own Markdown renderer builds the preview from text nodes, shows raw HTML as text, drops `javascript:` links and never loads remote images (which would be network requests). XML is checked for well-formedness before the browser parses it, because the browser's error page uses an inline style that the policy blocks.
- **Done (December 2026), Batch C:** PDF to images (PNG/JPEG, all pages as a ZIP made by `lib/zip.js`), PDF to text, and a QR Code Reader (images, pasted pictures and the camera; `lib/qrcontent.js` explains links, Wi-Fi, contacts and 2FA secrets before anything is opened). No policy changes.
- **Not planned:** OCR (needs WebAssembly, so `'wasm-unsafe-eval'`) and audio/video conversion (ffmpeg.wasm, about 30 MB, plus cross-origin isolation headers). Both would weaken the policy.
- **Not planned:** Word/Excel/PowerPoint → PDF. High-quality conversion needs a server (LibreOffice), which would break the no-upload promise.
- Installable offline app (service worker + manifest), so the tools work with no connection at all.
- ~~Publish the source on GitHub and link it from the privacy page.~~ Done (MIT).
