<img src="assets/icons/logo.svg" alt="The Offgrid Toolbox logo: a grid of squares with one stepping out of it" width="72">

# The Offgrid Toolbox

Free developer and everyday tools that run **entirely in your browser**. Nothing you paste or open is uploaded, stored or tracked, and there's no sign-up. The privacy promise is **enforced by the browser**: every page's Content-Security-Policy includes `connect-src 'none'`, so the page cannot send anything over the network.

By Shailesh Dwivedi · Design and roadmap: [DESIGN.md](DESIGN.md)

## Why it exists

Most free online tools upload what you paste to their servers, and you can't see what happens to it next. In November 2025, watchTowr Labs showed what that can cost: two popular formatter sites, JSONFormatter and CodeBeautify, had publicly listed users' saved pastes through their "save" and "Recent Links" features. The researchers collected more than 80,000 pastes holding Active Directory passwords, cloud and API keys, private keys and KYC data, some from banks, government, healthcare and insurance. When they planted fake AWS keys on the sites, someone tried to use them within 48 hours, so attackers were already scraping these pages.

- watchTowr Labs: [Stop Putting Your Passwords Into Random Websites (Yes, Seriously, You Are The Problem)](https://labs.watchtowr.com/stop-putting-your-passwords-into-random-websites-yes-seriously-you-are-the-problem/) (the original research)
- BleepingComputer: [Code formatters expose thousands of secrets from banks, govt, tech orgs](https://www.bleepingcomputer.com/news/security/code-formatters-expose-thousands-of-secrets-from-banks-govt-tech-orgs)
- The Hacker News: [Years of JSONFormatter and CodeBeautify Leaks Expose Thousands of Passwords and API Keys](https://thehackernews.com/2025/11/years-of-jsonformatter-and-codebeautify.html)
- SecurityWeek: [Thousands of Secrets Leaked on Code Formatting Platforms](https://www.securityweek.com/thousands-of-secrets-leaked-on-code-formatting-platforms/)
- Help Net Security: [Popular code formatting sites are exposing credentials and other secrets](https://helpnetsecurity.com/2025/11/25/code-formatting-sites-exposing-secrets)

The Offgrid Toolbox takes the opposite approach. Your data never leaves the browser, and there is nothing to save or share, so there is nothing to leak.

## Tools (41)

| Category | Tools |
|---|---|
| Data & formats | JSON formatter & JSON ↔ YAML converter · Text diff · Regex tester · JSON ↔ CSV converter · CSV viewer · Markdown table generator · Markdown preview · XML formatter & validator · SQL formatter · JSON ↔ TOML converter · JSONPath tester · JSON Schema validator |
| SRE & DevOps | Cron generator & explainer (Unix, Kubernetes, GitHub Actions, AWS EventBridge, Quartz) · Timestamp converter · CIDR / subnet calculator · SLO & error budget calculator · SLO burn rate & alert calculator (with Prometheus rules) · Security headers checker · Kubernetes YAML checker · HTTP status codes & port numbers |
| Encoding & security | JWT decoder · Base64 / URL / HTML encoder · SHA hash generator & checksum verifier · Password & secret generator · UUID & ULID generator |
| Text & converters | Word & character counter · Case converter · Lorem ipsum generator · Number base converter · Unit converter · Color converter & contrast checker |
| PDF & images | PDF merge & split · Organize PDF pages (reorder, rotate, delete) · PDF page numbers & watermark · Images to PDF · PDF to images · PDF to text · QR code reader (image or camera) · Email to PDF: Outlook .msg and .eml (with attachments) · Image compressor & converter · QR code generator |

## What makes it different

- **A live network counter** on every page (🔒 0 sent · 0 blocked), read from the browser's own record of the page's requests, so visitors can watch it stay at zero while they work.
- **Paste anything** on the home page: paste a JWT, JSON or YAML, a cron expression, a timestamp, Base64, an IP or CIDR block, a hash, a link, a Kubernetes manifest, response headers, a UUID, a color or CSV, and it opens the right tool.
- **Works offline and installs as an app**: a service worker keeps a copy of the site's own files (about 3.6 MB). It never stores anything a person enters.
- **No save or share links by design**, which is how other formatter sites leaked users' secrets (see [Why it exists](#why-it-exists)).

## Run it locally

Needs Python 3 (for the preview server only; the site itself is plain HTML, CSS and JavaScript with no build step).

```
python scripts/serve.py          # http://127.0.0.1:8090/
```

## Checks

```
python scripts/check_site.py     # static checks: same strict policy on every page, no inline code,
                                 # no third-party URLs, no network APIs, registry matches the files,
                                 # offline file list up to date
python scripts/run_tests.py      # 172 browser tests in headless Edge/Chrome, plus the network
                                 # counter on real top-level pages
```

`run_tests.py` runs the unit tests for the logic (cron in five formats, CIDR, diff, SLO and burn rates, security headers, Kubernetes checks, CSV, IDs, passwords, text, number bases, units, colors, PDF stamping, XML, SQL, TOML, JSONPath, JSON Schema, Markdown, JWT, encoding, timestamps, page ranges, paste detection) and then opens every page and uses each tool: it really merges and splits PDFs, converts an image, generates QR downloads, hands pasted text to a tool, checks the offline copy, and checks that a runaway regex is stopped. Every page must load with **zero CSP violations and zero errors**, and the network counter must still read **0 sent · 0 blocked** after real use.

After changing any page or asset, run `python scripts/update_sw.py` to refresh the offline file list (`check_site.py` reminds you).

**User help** lives in `docs/help/<tool>.md` (Steps, Example with optional "Try it" buttons, Good to know, Questions; the format is described at the top of `scripts/update_help.py`). After editing it, or adding a tool, run `python scripts/update_help.py`: it writes the help into each tool page as plain HTML (readable without JavaScript and by search engines) and the tool list into the Help page. `check_site.py` fails if a tool has no help or a page is out of date, and a test clicks every "Try it" example. `python scripts/make_icons.py [LETTERS]` redraws and embeds the app icons, for example after a rename.

`tests/mobile.html` shows pages side by side at phone width (375 px).

## Deploying to AWS

The live site is a private S3 bucket behind CloudFront, created from one CloudFormation template (`infra/template.yaml`) and published by one command. **[docs/Deployment_Guide.pdf](docs/Deployment_Guide.pdf)** is the step-by-step runbook (also as [Word](docs/Deployment_Guide.docx)).

```
pip install -r requirements-deploy.txt          # boto3 and PyYAML, only needed to deploy
copy infra\params.example.yaml infra\params.yaml  # your settings (git-ignored)
python scripts/deploy.py --dry-run               # show what would happen, change nothing
python scripts/deploy.py                         # deploy: stack, upload, cache refresh
python scripts/deploy.py --skip-infra            # later updates: upload changed files only
python scripts/test_deploy.py                    # tests for the deploy script and template
```

The deploy runs `check_site.py` first and uploads nothing if it fails. It publishes only what the site serves (the files in the offline list, plus `sw.js` and `404.html`). The template sends the same security headers as `scripts/serve.py`, including the two path rules (worker scripts and the QR reader's camera), and `test_deploy.py` checks that they match.

## Project structure

```
index.html                 home page: search + catalogue
404.html                   "page not found" (shown by CloudFront for any missing address)
help/                      the Help page: finding tools, files, offline use, shortcuts, troubleshooting
docs/help/<slug>.md        each tool's How to use text (copied into its page by scripts/update_help.py)
privacy/                   how the privacy guarantee is enforced
feedback/                  bug reports and tool requests, by email or GitHub (no form: the site sends nothing)
.github/ISSUE_TEMPLATE/    bug report and tool request templates
tools/<slug>/index.html    one page per tool
assets/css/site.css        the only stylesheet (light and dark themes)
assets/js/registry.js      site name and the list of tools
assets/js/shell.js         shared header, footer and the reserved ad/support slots
assets/js/netmeter.js      the live network counter in the header
assets/js/recent.js        "Recently used" tool names (this browser only)
assets/js/ui.js            small DOM helpers, including the "Paste anything" hand-off
assets/js/lib/             pure logic, unit-tested (cron, cidr, diff, slo, jwt, encode, time, pages, detect, rtf, email, mime)
assets/icons/              app icons (embedded into the pages and manifest by make_icons.py)
manifest.webmanifest       app manifest, for "Install"
sw.js                      service worker: the offline copy of the site's own files
assets/js/tools/           one script per tool
assets/js/workers/         regex worker (keeps a slow pattern from freezing the page)
assets/vendor/             pdf-lib, js-yaml, qrcode-generator (MIT), served from this site
scripts/                   preview server, tests, static checks, vendor download, deploy
infra/                     AWS CloudFormation template and the settings example
docs/Deployment_Guide.*    step-by-step AWS deployment runbook (PDF and Word)
tests/                     unit and page tests
```

## Adding a tool

1. Add an entry to `TOOLS` in `assets/js/registry.js`.
2. Copy any `tools/<slug>/index.html` as a starting point (it carries the required policy), and write `assets/js/tools/<slug>.js`.
3. Put any non-trivial logic in `assets/js/lib/` with unit tests in `tests/unit.js`, and add a page test in `tests/pages.js`.
4. Run `scripts/check_site.py` and `scripts/run_tests.py`.

## Third-party code

| Library | Version | License | Used for |
|---|---|---|---|
| [pdf-lib](https://github.com/Hopding/pdf-lib) | 1.17.1 | MIT | PDF merge and split |
| [js-yaml](https://github.com/nodeca/js-yaml) | 4.1.0 | MIT | JSON ↔ YAML, Kubernetes YAML checker |
| [pdfjs-dist](https://github.com/mozilla/pdf.js) | 6.5.438 | Apache-2.0 | PDF to images and text (run inside the page, no worker) |
| [jsQR](https://github.com/cozmo/jsQR) | 1.4.0 | Apache-2.0 | Reading QR codes |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) | 1.4.4 | MIT | QR codes |
| [@kenjiuno/msgreader](https://github.com/HiraokaHyperTools/msgreader) | 1.29.0 | Apache-2.0 | Reading Outlook .msg emails |
| [@kenjiuno/decompressrtf](https://www.npmjs.com/package/@kenjiuno/decompressrtf) | 0.1.4 | BSD-2-Clause | Decompressing Outlook's RTF email bodies |

`python scripts/fetch_vendor.py` downloads the first three again from npm, checking each against the registry's sha512 integrity value. `python scripts/bundle_msgreader.py` does the same for the two email libraries and wraps their modules into one static file (`assets/vendor/msgreader.js`), replacing the iconv-lite dependency with the browser's TextDecoder. `python scripts/fetch_msg_fixtures.py` downloads the sample Outlook emails the tests use (from the msgreader project, pinned to one commit).

`.eml` emails (the standard internet format used by Gmail, Thunderbird and Apple Mail) are read by our own MIME reader, `assets/js/lib/mime.js`, with no library. `python scripts/make_eml_fixtures.py` writes its test emails with Python's standard `email` library, so the reader is checked against an independent implementation.

## License

[MIT](LICENSE) © 2026 Shailesh Dhar Dwivedi. The vendored libraries keep their own MIT licenses (in `assets/vendor/`).
