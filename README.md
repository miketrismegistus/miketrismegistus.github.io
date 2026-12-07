# Mike P — Portfolio (Phase 1)

Static consulting landing site for **Mike P**, AI systems builder & automation specialist (Manitoba, Canada).

**Live target:** [https://miketrismegistus.github.io/](https://miketrismegistus.github.io/)

## Stack

- Plain HTML / CSS / JS — no framework, no build step
- Deploy: GitHub Pages via Actions (`.github/workflows/deploy.yml`)

## Local preview

Open `index.html` in a browser, or serve the folder:

```bash
# Python
python -m http.server 8080

# Node
npx serve .
```

Then visit `http://localhost:8080`.

## Content rules (non-negotiable)

1. **No numbers** — no dollar amounts, no “N systems,” no challengeable stats. Proof is qualitative only.
2. **No client names or identifiable details** — fully anonymized case study.
3. **No real client screenshots** — hero uses a generic architecture SVG.
4. **Broad positioning** — AI systems that replace repetitive work; not industry-locked.
5. **Contact:** `mikepauls94@gmail.com` with subject `Automation audit request`.
6. **No fabricated testimonials or logos.**

## Structure

```
.
├── index.html
├── assets/style.css
├── assets/script.js
├── robots.txt
├── sitemap.xml
├── .github/workflows/deploy.yml
└── README.md
```

## Deploy

1. Create public repo `miketrismegistus.github.io` under the GitHub user of the same name.
2. Push this folder’s site files to `main`.
3. Enable **Settings → Pages → Source: GitHub Actions**.
4. Confirm the workflow succeeds; site is live at the stock Pages URL.

Vault project notes: `STATUS.md`, `PLAN.md`, `Log.md` (not required for Pages).

## Contributing & Security

- See [CONTRIBUTING.md](CONTRIBUTING.md) for local preview instructions, brand guidelines, and PR verification steps.
- See [SECURITY.md](SECURITY.md) for our security model and how to report vulnerabilities privately via GitHub Security Advisories.

## License

Code: MIT, see LICENSE. The Dime AI name, logo and written content are not covered by the code license.
