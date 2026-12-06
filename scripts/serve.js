// Minimal static file server for local development. No dependencies.
// Usage: npm run dev   (or: PORT=8080 node scripts/serve.js)
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";

const root = resolve(process.cwd());
const port = Number(process.env.PORT || 4173);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".map": "application/json; charset=utf-8",
};

function safePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0].split("#")[0]);
  const target = resolve(join(root, normalize(decoded)));
  if (target !== root && !target.startsWith(root + sep)) return null;
  return target;
}

function sendFile(res, file, status = 200) {
  const ext = extname(file).toLowerCase();
  res.writeHead(status, {
    "Content-Type": TYPES[ext] || "application/octet-stream",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  createReadStream(file).pipe(res);
}

const server = createServer((req, res) => {
  const requested = safePath(req.url || "/");
  if (!requested) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad request");
    return;
  }

  let file = requested;
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");

  if (existsSync(file) && statSync(file).isFile()) {
    sendFile(res, file);
    return;
  }

  // Unknown paths with no file extension get the branded 404 page.
  if (!extname(file)) {
    const notFound = join(root, "404.html");
    if (existsSync(notFound)) {
      sendFile(res, notFound, 404);
      return;
    }
  }

  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("404 Not Found");
});

server.listen(port, () => {
  console.log(`Steivy Hub dev server: http://localhost:${port}`);
  console.log("Press Ctrl+C to stop.");
});
