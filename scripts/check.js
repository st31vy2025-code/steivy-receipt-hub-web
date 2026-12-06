// Small sanity check used by `npm run check`. It does not replace real tests.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(process.cwd());
const problems = [];
const required = [
  "index.html",
  "app.js",
  "styles.css",
  "sw.js",
  "manifest.json",
  "firebase-config.js",
  "privacy.html",
  "terms.html",
  "support.html",
  "404.html",
  "legal.css",
  "robots.txt",
  "sitemap.xml",
  "favicon.ico",
  "assets/og-image.jpg",
  "assets/logo.svg",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/icon-maskable-512.png",
];

for (const file of required) {
  if (!existsSync(resolve(root, file))) problems.push(`missing file: ${file}`);
}

function read(file) {
  return readFileSync(resolve(root, file), "utf8");
}

try {
  const manifest = JSON.parse(read("manifest.json"));
  for (const key of ["name", "short_name", "start_url", "display", "icons"]) {
    if (!manifest[key]) problems.push(`manifest.json missing "${key}"`);
  }
  if (!Array.isArray(manifest.icons) || !manifest.icons.length) {
    problems.push("manifest.json has no icons");
  }
  if (!manifest.icons?.some((icon) => icon.purpose === "maskable")) {
    problems.push("manifest.json has no maskable icon");
  }
} catch (error) {
  problems.push(`manifest.json is not valid JSON: ${error.message}`);
}

const index = read("index.html");
if (!index.includes("og:image")) problems.push("index.html is missing og:image");
if (!index.includes("favicon.ico")) problems.push("index.html is missing the .ico fallback");
if (!index.includes("manifest.json")) problems.push("index.html is missing the manifest link");

try {
  const pkg = JSON.parse(read("package.json"));
  const sw = read("sw.js");
  const match = sw.match(/steivy-hub-v(\d+)/);
  if (match && Number(match[1]) !== Number(pkg.version.split(".")[0])) {
    problems.push(
      `service worker cache v${match[1]} does not match package version ${pkg.version}`
    );
  }
} catch (error) {
  problems.push(`package.json is not valid JSON: ${error.message}`);
}

if (problems.length) {
  console.error("Checks failed:");
  for (const problem of problems) console.error(" - " + problem);
  process.exit(1);
}

console.log("All checks passed.");
