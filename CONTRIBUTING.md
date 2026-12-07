# Contributing to dimeai.dev

Thank you for your interest in contributing to the `dimeai.dev` static marketing site.

## Core Principles

- **No build step.** This is a plain HTML, CSS, and vanilla JS site deployed directly to GitHub Pages (`.github/workflows/deploy.yml`). Do not introduce frameworks, bundlers, or build toolchains.
- **Follow `_brand` `BRAND.md` tokens.** Keep all styling (colors, typography, spacing, and visual hierarchy) aligned with the `_brand` `BRAND.md` design tokens.
- **Never commit form secrets.** The lead form (`lead.html`) posts to a third-party form endpoint. Never commit form secrets, API keys, webhook tokens, or `.env*` files.
- **Follow content rules.** Keep copy, case studies, and visuals aligned with the content rules in [README.md](README.md) (no client names, real client screenshots, fabricated testimonials, or unverified numbers).

## Local Preview

No build step or package installation is required. Serve the repository root locally with any static HTTP server:

```bash
# Node
npx serve .

# Python
python -m http.server 8080
```

Then open the local URL printed by the server (for example `http://localhost:3000` or `http://localhost:8080`).

## Verification Before Opening a PR

1. Preview all modified pages locally across desktop and mobile viewports (`index.html`, `audit.html`, `for-business-owners.html`, `lead.html`, `thanks.html`).
2. Check the browser console for JavaScript errors, broken links, or missing assets.
3. Confirm styling follows `_brand` `BRAND.md` tokens.
4. Confirm no secrets, form credentials, or personal data were added to the diff.
5. If pages were added or renamed, verify `sitemap.xml`, `robots.txt`, and `CNAME` remain accurate.

## License

Code contributions are governed by the [MIT License](LICENSE). The Dime AI name, logo, and written content are not covered by the code license.
