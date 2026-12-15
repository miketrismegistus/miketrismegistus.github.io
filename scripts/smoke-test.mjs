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

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900, checkOverflow: false },
  { name: "mobile", width: 412, height: 915, checkOverflow: true },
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
