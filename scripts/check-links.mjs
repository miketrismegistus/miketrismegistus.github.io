import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();

/**
 * Known external-branch exception:
 * `/evaluate` is owned by a separate branch/worker and may not exist in this
 * checkout yet. Remove this exception once `evaluate.html` lands on `main`.
 */
const ALLOWED_MISSING = new Set(["/evaluate"]);

const htmlFiles = fs
  .readdirSync(rootDir)
  .filter((name) => name.endsWith(".html"))
  .sort();

const attrRegex = /\b(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
const ignoredSchemes = /^(?:https?:|mailto:|tel:|data:|javascript:)/i;

const broken = [];
let checkedCount = 0;

function resolveTarget(rawTarget, sourceFile) {
  const clean = rawTarget.split("#")[0].split("?")[0].trim();
  if (!clean) return null;

  if (ALLOWED_MISSING.has(clean)) {
    return { allowed: true, clean };
  }

  let candidate;
  if (clean === "/") {
    candidate = path.join(rootDir, "index.html");
  } else if (clean.startsWith("/")) {
    candidate = path.join(rootDir, clean.slice(1));
  } else {
    candidate = path.resolve(path.dirname(sourceFile), clean);
  }

  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return { exists: true, clean };
  }

  // GitHub Pages serves `/assistant` from `assistant.html`
  if (!path.extname(candidate)) {
    const htmlCandidate = `${candidate}.html`;
    if (fs.existsSync(htmlCandidate) && fs.statSync(htmlCandidate).isFile()) {
      return { exists: true, clean };
    }
  }

  return { exists: false, clean };
}

for (const file of htmlFiles) {
  const fullPath = path.join(rootDir, file);
  const content = fs.readFileSync(fullPath, "utf8");
  let match;
  while ((match = attrRegex.exec(content)) !== null) {
    const raw = (match[1] ?? match[2] ?? "").trim();
    if (!raw || raw.startsWith("#") || ignoredSchemes.test(raw)) continue;

    checkedCount += 1;
    const result = resolveTarget(raw, fullPath);
    if (result && !result.allowed && !result.exists) {
      broken.push({ file, target: raw });
    }
  }
}

if (broken.length > 0) {
  console.error("Broken internal links found:");
  for (const item of broken) {
    console.error(`  ${item.file}: ${item.target}`);
  }
  process.exit(1);
}

console.log(
  `Internal link check passed (${checkedCount} links across ${htmlFiles.length} HTML files; /evaluate exempted).`
);
