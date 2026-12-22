// A small static server for local preview: `npm run dev`, then open
// http://127.0.0.1:8000/. `--host` serves on the network for a phone test.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const port = Number(process.env.PORT ?? 8000);
const host = process.argv.includes("--host") ? "0.0.0.0" : "127.0.0.1";

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".gif": "image/gif",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

// Send the same headers Netlify will (the `/*` block of _headers), so a
// Content-Security-Policy problem shows up locally first.
const siteHeaders = {};
try {
  let inAll = false;
  for (const line of (await readFile(join(root, "_headers"), "utf8")).split(/\r?\n/)) {
    if (/^\S/.test(line)) inAll = line.trim() === "/*";
    else if (inAll && line.includes(":")) {
      const i = line.indexOf(":");
      siteHeaders[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
    }
  }
} catch {
  // No _headers file: serve without them.
}

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  for (const [k, v] of Object.entries(siteHeaders)) res.setHeader(k, v);
  let file = normalize(join(root, path));
  if (!file.startsWith(root + sep) && file !== root) {
    res.writeHead(403).end();
    return;
  }
  try {
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" }).end("Not found");
  }
}).listen(port, host, () => {
  console.log(`Bashfolio at http://${host === "0.0.0.0" ? "localhost" : host}:${port}/`);
});
