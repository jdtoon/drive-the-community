/**
 * Zero-dependency local HTTP preview server for the D3 @final-third/ui showcase.
 * Serves the built Vite bundle from packages/ui/dist on 127.0.0.1:4175.
 * Usage: node ./scripts/serve-d3-showcase.mjs [port]
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const port = Number.parseInt(process.argv[2] ?? "4175", 10);
const showcaseDir = path.resolve(process.cwd(), "packages/ui/dist");

if (!fs.existsSync(path.join(showcaseDir, "index.html"))) {
  console.error(
    `Missing built D3 showcase at ${showcaseDir}. Run "pnpm --filter @final-third/ui build" first.`,
  );
  process.exit(1);
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8",
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url ?? "/").split("?")[0];
  const relative = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const resolved = path.resolve(showcaseDir, relative);

  if (
    !resolved.startsWith(showcaseDir) ||
    !fs.existsSync(resolved) ||
    fs.statSync(resolved).isDirectory()
  ) {
    res.writeHead(404, {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end("Not found");
    return;
  }

  const ext = path.extname(resolved).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
    "Cache-Control": "no-store",
  });
  fs.createReadStream(resolved).pipe(res);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`D3 UI Showcase running at http://127.0.0.1:${port}/`);
});
