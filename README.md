# Private Toolbox

Free developer and everyday tools that run **entirely in your browser**. Nothing you paste or open is uploaded, stored or tracked, and there's no sign-up. The privacy promise is **enforced by the browser**: every page's Content-Security-Policy includes `connect-src 'none'`, so the page cannot send anything over the network.

By Shailesh Dwivedi · Design and roadmap: [DESIGN.md](DESIGN.md)

## Tools (v1)

| Category | Tools |
|---|---|
| Data & formats | JSON formatter & JSON ↔ YAML converter · Text diff · Regex tester |
| SRE & DevOps | Cron generator & explainer · Timestamp converter · CIDR / subnet calculator · SLO & error budget calculator |
| Encoding & security | JWT decoder · Base64 / URL / HTML encoder · SHA hash generator & checksum verifier |
| PDF & images | PDF merge & split · Image compressor & converter · QR code generator |

## Run it locally

Needs Python 3 (for the preview server only; the site itself is plain HTML, CSS and JavaScript with no build step).

```
python scripts/serve.py          # http://127.0.0.1:8090/
```

## Checks

```
python scripts/check_site.py     # static checks: same strict policy on every page, no inline code,
                                 # no third-party URLs, no network APIs, registry matches the files
python scripts/run_tests.py      # 54 browser tests in headless Edge/Chrome
```

`run_tests.py` runs the unit tests for the logic (cron, CIDR, diff, SLO, JWT, encoding, timestamps, page ranges) and then opens every page and uses each tool: it really merges and splits PDFs, converts an image, generates QR downloads, and checks that a runaway regex is stopped. Every page must load with **zero CSP violations and zero errors**.

`tests/mobile.html` shows pages side by side at phone width (375 px).

## Project structure

```
index.html                 home page: search + catalogue
privacy/                   how the privacy guarantee is enforced
tools/<slug>/index.html    one page per tool
assets/css/site.css        the only stylesheet (light and dark themes)
assets/js/registry.js      site name and the list of tools
assets/js/shell.js         shared header, footer and the reserved ad/support slots
assets/js/ui.js            small DOM helpers
assets/js/lib/             pure logic, unit-tested (cron, cidr, diff, slo, jwt, encode, time, pages)
assets/js/tools/           one script per tool
assets/js/workers/         regex worker (keeps a slow pattern from freezing the page)
assets/vendor/             pdf-lib, js-yaml, qrcode-generator (MIT), served from this site
scripts/                   preview server, tests, static checks, vendor download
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
| [js-yaml](https://github.com/nodeca/js-yaml) | 4.1.0 | MIT | JSON ↔ YAML |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) | 1.4.4 | MIT | QR codes |

`python scripts/fetch_vendor.py` downloads them again from npm, checking each against the registry's sha512 integrity value.

## License

[MIT](LICENSE) © 2026 Shailesh Dhar Dwivedi. The vendored libraries keep their own MIT licenses (in `assets/vendor/`).
