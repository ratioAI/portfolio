// Kleiner Webserver für die Tests. Liefert das Repo so aus wie GitHub Pages:
// "/" wird zu index.html, unbekannte Pfade bekommen 404.html mit Status 404.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const port = Number(process.argv[2] ?? 4173);

// ES-Module laden nur mit text/javascript
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8"
};

async function send(res, status, file) {
  const body = await readFile(file);
  res.writeHead(status, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
  res.end(body);
}

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const file = normalize(join(root, path.endsWith("/") ? path + "index.html" : path));
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  try {
    await send(res, 200, file);
  } catch {
    try { await send(res, 404, join(root, "404.html")); }
    catch { res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found"); }
  }
}).listen(port, () => console.log(`http://localhost:${port}`));
