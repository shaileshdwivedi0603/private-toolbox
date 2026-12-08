# The Offgrid Toolbox: Design

**Status:** v1 built and tested (13 tools). Source public on GitHub under the MIT license; not yet deployed.

## 1. Goals

- Useful everyday and developer tools on one site, **free**, with **no sign-up and no payment details**.
- **No user data is stored or sent anywhere.** Every tool runs in the browser.
- The privacy promise is **provable**: enforced by the browser, checkable by anyone.
- Near-zero running cost, and nothing on a server to operate or secure.
- Room to **earn later** without breaking the promise (section 5).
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
- **Offline and installable**: `manifest.webmanifest` and a service worker (`sw.js`). The worker caches only the site's own files (about 70 files, 1.2 MB), network first so online visitors always get the latest version. `scripts/update_sw.py` writes its file list and a content-hash version; `check_site.py` fails if they're stale. Verified by loading the site, stopping the server completely, and opening a tool page, which still worked.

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
- The hosting will add headers that can't go in a `<meta>` tag: `frame-ancestors 'none'`, HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` and a restrictive `Permissions-Policy`. `scripts/serve.py` sends the same set locally.

## 4. Testing

| Check | What it proves |
|---|---|
| `scripts/check_site.py` | Every page has exactly the site policy, no inline code, no third-party references, no broken links, no network APIs in our code; the registry matches the files; the offline file list is current |
| `scripts/run_tests.py` → unit tests | The logic modules, including edge cases (Feb 29 and impossible cron schedules, /31 and /32 subnets, UTF-8 Base64, expired JWTs, what "Paste anything" must *not* match) |
| `scripts/run_tests.py` → page tests | Every page loads with **zero CSP violations and zero errors**, and each tool works when used: PDFs are really merged and split, an image is converted, QR files are generated, pasted text reaches the right tool, the offline copy is complete, a runaway regex is stopped. The network counter must read 0 after real use. |
| `scripts/run_tests.py` → top-level pages | The counter reads "0 sent · 0 blocked" on real top-level pages too (where browsers fetch icons and manifests, unlike in the iframe tests) |
| `tests/mobile.html` | Layouts at phone width (375 px) |

## 5. Advertising and earning: phased plan

The layout reserves fixed-size slots from day one, so adding real ad units later causes **no layout shift**:
- a **banner** below each tool (minimum height 90 px, for a 728×90 or responsive unit);
- a **rail** on wide screens (300 px wide, minimum height 250 px, for a 300×250 unit).

| Phase | When | What goes in the slots | Policy changes |
|---|---|---|---|
| **1 (now)** | Launch | Our own content: the privacy explanation, related tools, links to the author | None |
| **2** | Steady traffic (~10k views/month) | Donations (GitHub Sponsors / Buy Me a Coffee) and **EthicalAds** (developer ads, no tracking cookies) or a self-hosted static sponsor image | Only what the chosen provider needs (e.g. its image host in `img-src`), still no tracking |
| **3** | Only if worthwhile | Google AdSense or similar | **Tool isolation first** (below), a cookie-consent banner for EU/UK visitors, and an updated privacy page |

**Phase 3 isolation design:** each tool moves into an iframe served from a **separate subdomain** (for example `run.example.com`), which keeps the current strict policy, including `connect-src 'none'`. The outer page on the main domain hosts the ads. Because the two are different origins, ad scripts cannot read the frame's contents. The promise then becomes "your data never leaves your device", which stays true. "No tracking" would no longer be true, and the privacy page will say so.

Before earning any income, check the employer's policy on paid side projects.

## 6. Hosting and cost

Plan: reuse the portfolio site's AWS setup (private S3 bucket + CloudFront with Origin Access Control, a CloudFront Function for `index.html` paths, and a response-headers policy for the security headers).

| Item | Estimated monthly cost |
|---|---|
| CloudFront | $0 within the always-free tier (1 TB transfer, 10M requests per month) |
| S3 storage (about 1 MB) | under $0.01 |
| Domain (optional) | about $13-15/year, plus $0.50/month for a Route 53 hosted zone |

Alternatives at $0: Cloudflare Pages (supports custom headers) or GitHub Pages (custom headers are limited, but the `<meta>` policy still applies).

## 7. Roadmap

- **Next tools:** YAML/Kubernetes manifest checker, JSON ↔ CSV, SQL formatter, UUID/ULID and password generator, Markdown preview, unit and number-base converters, color converter and contrast checker, PDF → images, image → PDF, OCR (Tesseract.js, large download).
- **Not planned:** Word/Excel/PowerPoint → PDF. High-quality conversion needs a server (LibreOffice), which would break the no-upload promise.
- Installable offline app (service worker + manifest), so the tools work with no connection at all.
- ~~Publish the source on GitHub and link it from the privacy page.~~ Done (MIT).
