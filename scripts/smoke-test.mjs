import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright";

const rootDir = process.cwd();

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

const HOURLY_PATTERN = /\bper hour\b|\/hr\b|\/hour\b|hourly/i;

const EXPECTED_HEADER_NAV = [
  "Offers",
  "Assistant",
  "Evaluate",
  "Lodging",
  "Services",
  "Work",
  "For business owners",
  "About",
  "Book a 20-minute call",
];

const EXPECTED_FOOTER_NAV = [
  "Home",
  "Offers",
  "Apps",
  "Assistant",
  "Evaluate",
  "Lodging",
  "Services",
  "Process",
  "Work",
  "For business owners",
  "About",
  "Book a 20-minute call",
];

const EXPECTED_CURRENT = {
  "index.html": { header: "Dime AI — home", footer: "Home" },
  "assistant.html": { header: "Assistant", footer: "Assistant" },
  "evaluate.html": { header: "Evaluate", footer: "Evaluate" },
  "lodging.html": { header: "Lodging", footer: "Lodging" },
  "for-business-owners.html": {
    header: "For business owners",
    footer: "For business owners",
  },
};

const VIEWPORTS = [
  { name: "desktop-1440", width: 1440, height: 900, checkOverflow: true, checkDesktopNav: true },
  { name: "desktop-1280", width: 1280, height: 800, checkOverflow: true, checkDesktopNav: true },
  { name: "mobile-412", width: 412, height: 915, checkOverflow: true },
  { name: "mobile-390", width: 390, height: 844, checkOverflow: true, checkMobileUi: true },
  { name: "mobile-360", width: 360, height: 800, checkOverflow: true, checkMobile360: true },
];

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = decodeURIComponent((req.url || "/").split("?")[0]);
      let filePath = path.join(rootDir, reqPath === "/" ? "index.html" : reqPath.slice(1));

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        const htmlPath = `${filePath}.html`;
        if (fs.existsSync(htmlPath) && fs.statSync(htmlPath).isFile()) {
          filePath = htmlPath;
        }
      }

      if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });

    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function isFontConsoleError(msg) {
  const text = msg.text();
  const loc = msg.location()?.url || "";
  return (
    /fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(text) ||
    /fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(loc)
  );
}

const htmlFiles = fs
  .readdirSync(rootDir)
  .filter((name) => name.endsWith(".html"))
  .sort();

const { server, baseUrl } = await startServer();
const browser = await chromium.launch();
const failures = [];

try {
  for (const file of htmlFiles) {
    const isPublic = file !== "audit.html";

    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();
      const consoleErrors = [];
      const pageErrors = [];

      page.on("console", (msg) => {
        if (msg.type() === "error" && !isFontConsoleError(msg)) {
          consoleErrors.push(msg.text());
        }
      });
      page.on("pageerror", (err) => {
        pageErrors.push(String(err));
      });

      const url = `${baseUrl}/${file}`;
      const response = await page.goto(url, { waitUntil: "networkidle" });

      if (!response || response.status() !== 200) {
        failures.push(`${file} (${vp.name}): unexpected status ${response?.status()}`);
      }

      if (consoleErrors.length > 0) {
        failures.push(`${file} (${vp.name}): console errors: ${consoleErrors.join(" | ")}`);
      }

      if (pageErrors.length > 0) {
        failures.push(`${file} (${vp.name}): page errors: ${pageErrors.join(" | ")}`);
      }

      if (vp.checkOverflow) {
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        if (overflow.scrollWidth > overflow.clientWidth) {
          failures.push(
            `${file} (${vp.name}): horizontal overflow (${overflow.scrollWidth}px > ${overflow.clientWidth}px)`
          );
        }
      }

      const bodyText = await page.evaluate(() => document.body.innerText || "");
      for (const banned of ["[placeholder]", "Founding spots left"]) {
        if (bodyText.includes(banned)) {
          failures.push(`${file} (${vp.name}): visible placeholder text "${banned}"`);
        }
      }
      const hourlyMatch = bodyText.match(HOURLY_PATTERN);
      if (hourlyMatch) {
        failures.push(`${file} (${vp.name}): prohibited hourly wording matched "${hourlyMatch[0]}"`);
      }

      // Public marketing page regression checks (all pages except audit.html)
      if (isPublic) {
        // Bug 6: lang="en-CA"
        if (vp.name === "desktop-1440") {
          const htmlLang = await page.evaluate(() => document.documentElement.getAttribute("lang"));
          if (htmlLang !== "en-CA") {
            failures.push(`${file}: expected lang="en-CA", got "${htmlLang}"`);
          }

          // Bug 4: Consistent header & footer nav + aria-current="page"
          const chrome = await page.evaluate(() => {
            const headerLinks = Array.from(document.querySelectorAll(".site-header .nav-list a")).map((a) =>
              a.textContent.trim()
            );
            const footerLinks = Array.from(document.querySelectorAll(".site-footer .footer-nav a")).map((a) =>
              a.textContent.trim()
            );
            const currentHeader = Array.from(
              document.querySelectorAll(".site-header a[aria-current='page']")
            ).map((a) => (a.getAttribute("aria-label") || a.textContent).trim());
            const currentFooter = Array.from(
              document.querySelectorAll(".site-footer a[aria-current='page']")
            ).map((a) => a.textContent.trim());
            const auditLinks = Array.from(document.querySelectorAll("a[href]")).filter((a) =>
              /audit\.html/i.test(a.getAttribute("href") || "")
            ).length;
            return { headerLinks, footerLinks, currentHeader, currentFooter, auditLinks };
          });

          if (JSON.stringify(chrome.headerLinks) !== JSON.stringify(EXPECTED_HEADER_NAV)) {
            failures.push(`${file}: inconsistent header nav: ${JSON.stringify(chrome.headerLinks)}`);
          }
          if (JSON.stringify(chrome.footerLinks) !== JSON.stringify(EXPECTED_FOOTER_NAV)) {
            failures.push(`${file}: inconsistent footer nav: ${JSON.stringify(chrome.footerLinks)}`);
          }
          if (chrome.auditLinks > 0) {
            failures.push(`${file}: links to audit.html`);
          }
          const expectedCurrent = EXPECTED_CURRENT[file];
          if (expectedCurrent) {
            if (!chrome.currentHeader.includes(expectedCurrent.header)) {
              failures.push(
                `${file}: expected header aria-current="${expectedCurrent.header}", got ${JSON.stringify(chrome.currentHeader)}`
              );
            }
            if (!chrome.currentFooter.includes(expectedCurrent.footer)) {
              failures.push(
                `${file}: expected footer aria-current="${expectedCurrent.footer}", got ${JSON.stringify(chrome.currentFooter)}`
              );
            }
          }

          // Bug 2: Branded 404.html checks
          if (file === "404.html") {
            const meta404 = await page.evaluate(() => {
              const viewport = document.querySelector("meta[name='viewport']")?.getAttribute("content") || "";
              const hrefs = Array.from(document.querySelectorAll("main a[href]")).map((a) =>
                a.getAttribute("href")
              );
              return { viewport, hrefs };
            });
            if (!meta404.viewport.includes("width=device-width")) {
              failures.push(`404.html: missing viewport meta`);
            }
            for (const reqHref of ["/", "/evaluate", "/lodging"]) {
              if (!meta404.hrefs.includes(reqHref)) {
                failures.push(`404.html: missing root-relative main link "${reqHref}"`);
              }
            }
            if (!meta404.hrefs.some((h) => h && h.startsWith("mailto:mike@dimeai.dev"))) {
              failures.push(`404.html: missing booking mailto link`);
            }
          }
        }

        // Bug 3: Desktop header single-line check at 1280px and 1440px
        if (vp.checkDesktopNav) {
          const navWrapIssues = await page.evaluate(() => {
            const issues = [];
            const links = Array.from(document.querySelectorAll(".site-header .nav-list a"));
            if (links.length === 0) return ["no header nav links"];
            const firstCenter = links[0].getBoundingClientRect().top + links[0].getBoundingClientRect().height / 2;
            for (const a of links) {
              const rect = a.getBoundingClientRect();
              const center = rect.top + rect.height / 2;
              if (Math.abs(center - firstCenter) > 4) {
                issues.push(`"${a.textContent.trim()}" wrapped onto a different row`);
              }
              if (rect.height > 48) {
                issues.push(`"${a.textContent.trim()}" wrapped internally (height ${Math.round(rect.height)}px)`);
              }
              const range = document.createRange();
              range.selectNodeContents(a);
              if (range.getClientRects().length > 1) {
                issues.push(`"${a.textContent.trim()}" text wrapped across ${range.getClientRects().length} lines`);
              }
            }
            return issues;
          });
          for (const issue of navWrapIssues) {
            failures.push(`${file} (${vp.name}): desktop header wrap: ${issue}`);
          }
        }

        // Bug 4: Mobile menu toggle works at 390px
        if (vp.checkMobileUi && file === "index.html") {
          const toggle = page.locator("[data-nav-toggle]");
          await toggle.click();
          const expanded = await toggle.getAttribute("aria-expanded");
          const isOpen = await page.locator("[data-nav]").evaluate((el) => el.classList.contains("is-open"));
          if (expanded !== "true" || !isOpen) {
            failures.push(`${file} (${vp.name}): mobile menu failed to open`);
          }
          await toggle.click();
          const closed = await toggle.getAttribute("aria-expanded");
          if (closed !== "false") {
            failures.push(`${file} (${vp.name}): mobile menu failed to close`);
          }
        }

        // Bug 1: Evaluate sample CMA table stacks cleanly on phones (360px & 390px) without cutoff
        if (file === "evaluate.html" && (vp.checkMobileUi || vp.checkMobile360)) {
          const cmaCheck = await page.evaluate(() => {
            const wrap = document.querySelector(".eval-sample-card .table-wrap");
            const table = document.querySelector(".eval-comps-table");
            if (!wrap || !table) return { ok: false, reason: "missing CMA table" };
            const wrapRect = wrap.getBoundingClientRect();
            const cells = Array.from(table.querySelectorAll("tbody th, tbody td"));
            const clipped = cells
              .filter((c) => c.getBoundingClientRect().right > window.innerWidth + 1)
              .map((c) => c.textContent.trim().slice(0, 24));
            return {
              ok: wrap.scrollWidth <= wrap.clientWidth + 1 && clipped.length === 0,
              scrollWidth: wrap.scrollWidth,
              clientWidth: wrap.clientWidth,
              wrapRight: wrapRect.right,
              clipped,
            };
          });
          if (!cmaCheck.ok) {
            failures.push(
              `${file} (${vp.name}): sample CMA table cut off (scrollWidth=${cmaCheck.scrollWidth}, clientWidth=${cmaCheck.clientWidth}, clipped=${JSON.stringify(cmaCheck.clipped)})`
            );
          }
        }

        // Assistant comparison table fits on phones (360px & 390px) without column clipping or sideways scroll
        if (file === "assistant.html" && (vp.checkMobileUi || vp.checkMobile360)) {
          const tableCheck = await page.evaluate(() => {
            const wrap = document.querySelector("#comparison .table-wrap");
            const table = document.querySelector("#comparison .data-table");
            if (!wrap || !table) return { ok: false, reason: "missing comparison table" };
            const wrapRect = wrap.getBoundingClientRect();
            const cells = Array.from(table.querySelectorAll("th, td"));
            const clipped = cells
              .filter((c) => {
                const r = c.getBoundingClientRect();
                return r.right > wrapRect.right + 1 || r.right > window.innerWidth + 1;
              })
              .map((c) => c.textContent.trim().slice(0, 24));
            return {
              ok: wrap.scrollWidth <= wrap.clientWidth + 1 && clipped.length === 0,
              scrollWidth: wrap.scrollWidth,
              clientWidth: wrap.clientWidth,
              clipped,
            };
          });
          if (!tableCheck.ok) {
            failures.push(
              `${file} (${vp.name}): comparison table clipped (scrollWidth=${tableCheck.scrollWidth}, clientWidth=${tableCheck.clientWidth}, clipped=${JSON.stringify(tableCheck.clipped)})`
            );
          }
        }

        // Bug 5: Diagram captions readable (>= 12px rendered) without overlap on phones
        if ((file === "index.html" || file === "for-business-owners.html") && vp.checkMobileUi) {
          const diagramIssues = await page.evaluate(() => {
            const issues = [];
            const svgs = Array.from(document.querySelectorAll("svg.flow-svg"));
            for (let si = 0; si < svgs.length; si++) {
              const svg = svgs[si];
              const vb = svg.viewBox.baseVal;
              const svgRect = svg.getBoundingClientRect();
              const scale = svgRect.width / vb.width;
              const texts = Array.from(svg.querySelectorAll("text"));
              const rects = [];
              for (const t of texts) {
                const cssPx = parseFloat(getComputedStyle(t).fontSize);
                const renderedPx = cssPx * scale;
                const box = t.getBoundingClientRect();
                const label = t.textContent.trim();
                if (renderedPx < 11.9) {
                  issues.push(`svg[${si}] "${label}" rendered at ${renderedPx.toFixed(1)}px (< 12px)`);
                }
                const groupRect = t.closest("g")?.querySelector("rect")?.getBoundingClientRect();
                if (groupRect) {
                  if (box.left < groupRect.left - 1 || box.right > groupRect.right + 1) {
                    issues.push(`svg[${si}] "${label}" overflows its box horizontally`);
                  }
                  if (box.top < groupRect.top - 1 || box.bottom > groupRect.bottom + 1) {
                    issues.push(`svg[${si}] "${label}" overflows its box vertically`);
                  }
                }
                for (const prev of rects) {
                  const overlapX = box.left < prev.box.right - 1 && box.right > prev.box.left + 1;
                  const overlapY = box.top < prev.box.bottom - 1 && box.bottom > prev.box.top + 1;
                  if (overlapX && overlapY) {
                    issues.push(`svg[${si}] "${label}" overlaps "${prev.label}"`);
                  }
                }
                rects.push({ label, box });
              }
            }
            return issues;
          });
          for (const issue of diagramIssues) {
            failures.push(`${file} (${vp.name}): diagram issue: ${issue}`);
          }
        }
      }

      await context.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}

if (failures.length > 0) {
  console.error("Playwright smoke test failed:");
  for (const f of failures) {
    console.error(`  - ${f}`);
  }
  process.exit(1);
}

console.log(
  `Playwright smoke test passed (${htmlFiles.length} pages x ${VIEWPORTS.length} viewports).`
);
