# Dime AI — Marketing Site (`dimeai.dev`)

Static marketing site for **Dime AI** — custom AI tools and automation for small business (Winnipeg, Manitoba, Canada).

**Live site:** [https://dimeai.dev/](https://dimeai.dev/)

## Stack

- Plain HTML / CSS / JS — no framework, no build step
- Fonts: IBM Plex Mono (headings, wordmark, numbers) + Inter (body)
- Deploy: GitHub Pages via Actions (`.github/workflows/deploy.yml`)

## Local preview

Open `index.html` in a browser, or serve the folder locally:

```bash
# Python
python -m http.server 8080

# Node
npx serve .
```

Then visit `http://localhost:8080` (or `http://localhost:8080/assistant.html`).

## CI & local checks

CI runs automatically on pull requests and pushes to `main` via `.github/workflows/ci.yml` (Node 22):

```bash
npm ci
npm run validate      # html-validate on all *.html
npm run check:links   # internal href/src resolution (/assistant -> assistant.html; /evaluate exempted until evaluate.html lands)
npx playwright install chromium
npm run test:smoke    # loads every top-level .html at 1440x900 and 412x915, checks 0 console/page errors, no mobile overflow, no hourly-rate wording
```

## Content rules (non-negotiable)

1. **Flat CAD pricing and sourced comparisons only** — the old "no numbers / no dollar amounts" rule is superseded **only** for the published offers' flat CAD prices and the sourced Manitoba admin-cost comparison (annual totals only). Never show hourly rates, hourly wages, hours worked, or unverified stats.
2. **No client names or identifiable details** — industry wording only; fully anonymized case study.
3. **No real client screenshots** — hero uses a generic architecture SVG.
4. **No fabricated testimonials or logos.**
5. **Contact:** `mike@dimeai.dev`.

## Structure

```text
.
├── index.html                    # Home page with Offers (Evaluate + Office Assistant)
├── assistant.html                # Dime AI Office Assistant offer (/assistant)
├── for-business-owners.html      # Multi-employee augmentation path
├── lead.html                     # 20-minute call page (mailto CTA)
├── audit.html                    # Audit worksheet
├── thanks.html                   # Form confirmation page
├── assets/
│   ├── style.css
│   └── script.js
├── scripts/
│   ├── check-links.mjs           # Internal link checker
│   └── smoke-test.mjs            # Playwright desktop + mobile smoke test
├── .github/workflows/
│   ├── ci.yml                    # PR & main validation workflow
│   └── deploy.yml                # GitHub Pages deploy on push to main
├── .htmlvalidate.json
├── package.json
├── package-lock.json
├── CNAME
├── robots.txt
├── sitemap.xml
└── README.md
```

## Pending content (search for these comments)

- `<!-- LEGAL-LINKS -->` in the footer of `index.html` and `assistant.html`: Terms, Privacy and Refunds links go back here once General Counsel's text is approved.
- `<!-- SEATS-LEFT -->` in `assistant.html`: re-add a hand-updated "Founding spots left: N of 3" line when ready.
- `<!-- TODO: switch to /evaluate -->` in `index.html`: the Evaluate card's Learn more button points at https://evaluate.dimeai.dev until the `/evaluate` landing page lands.

## Deploy

Merging to `main` automatically triggers the GitHub Pages deploy workflow (`.github/workflows/deploy.yml`), which publishes the static site to `https://dimeai.dev/`.

## Contributing & Security

- See [CONTRIBUTING.md](CONTRIBUTING.md) for local preview instructions, brand guidelines, and PR verification steps.
- See [SECURITY.md](SECURITY.md) for our security model and how to report vulnerabilities privately via GitHub Security Advisories.

## License

Code: MIT, see [LICENSE](LICENSE). The Dime AI name, logo and written content are not covered by the code license.
