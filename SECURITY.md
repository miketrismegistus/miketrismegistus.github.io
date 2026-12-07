# Security Policy

## Security Model

- **Static site architecture:** `dimeai.dev` is a plain HTML, CSS, and vanilla JS marketing site hosted on GitHub Pages with no build step, server-side runtime, or database.
- **Third-party lead form endpoint:** The lead form (`lead.html`) posts directly to a third-party form endpoint. Form submissions are not stored in this repository or handled by a custom backend.
- **No secrets in the repository:** Never commit form secrets, API keys, webhook tokens, or `.env*` files. Anything checked into client-side HTML/CSS/JS is public.
- **Minimal external dependencies:** Avoid adding unnecessary third-party scripts to minimize XSS and supply-chain exposure.

## Reporting a Vulnerability

If you discover a security vulnerability in `dimeai.dev`:

1. **Do not** open a public GitHub issue with exploit details.
2. Report it privately using this repository's **GitHub Security Advisories** (**Security** tab -> **Report a vulnerability**).
3. Include steps to reproduce, affected pages or files, and potential impact. We will acknowledge receipt and coordinate a fix before public disclosure.
