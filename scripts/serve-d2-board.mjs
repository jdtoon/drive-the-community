/**
 * Zero-dependency local HTTP preview server for the D2 UX Flows & Edge States Board.
 * Usage: node scripts/serve-d2-board.mjs [port]
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const port = Number.parseInt(process.argv[2] ?? "4174", 10);
const boardDir = path.resolve(process.cwd(), "docs/design/d2-ux-flows-board");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8",
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url ?? "/").split("?")[0];
  const relative = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const resolved = path.resolve(boardDir, relative);

  if (
    !resolved.startsWith(boardDir) ||
    !fs.existsSync(resolved) ||
    fs.statSync(resolved).isDirectory()
  ) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const ext = path.extname(resolved);
  res.writeHead(200, {
    "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
    "Cache-Control": "no-store",
  });
  fs.createReadStream(resolved).pipe(res);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`D2 UX Flows & Edge States Board running at http://127.0.0.1:${port}/`);
});
