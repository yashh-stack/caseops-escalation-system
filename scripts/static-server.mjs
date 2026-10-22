import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { basename, extname, join, normalize, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const runtimeDir = fileURLToPath(new URL(".", import.meta.url));
const root = basename(runtimeDir) === "dist"
  ? join(runtimeDir, "public")
  : join(runtimeDir, "..", "dist", "public");
const port = Number(process.env.PORT || 3000);

export function contentTypeFor(pathname) {
  return {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".woff2": "font/woff2",
  }[extname(pathname).toLowerCase()] || "application/octet-stream";
}

export function safeFilePath(pathname) {
  const decoded = decodeURIComponent(pathname.split("?")[0]);
  const candidate = normalize(join(root, decoded === "/" ? "index.html" : decoded));
  const rel = relative(root, candidate);
  return rel && !rel.startsWith("..") ? candidate : null;
}

function sendFile(res, filePath) {
  res.writeHead(200, {
    "Content-Type": contentTypeFor(filePath),
    "Cache-Control": filePath.includes("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
  });
  createReadStream(filePath).pipe(res);
}

const server = createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    res.end();
    return;
  }

  let filePath;
  try {
    filePath = safeFilePath(req.url || "/");
  } catch {
    res.writeHead(400);
    res.end("Bad request");
    return;
  }

  if (!filePath || !existsSync(filePath) || !statSync(filePath).isFile()) {
    filePath = join(root, "index.html");
  }

  if (req.method === "HEAD") {
    res.writeHead(200, { "Content-Type": contentTypeFor(filePath) });
    res.end();
    return;
  }
  sendFile(res, filePath);
});

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(port, "0.0.0.0", () => {
    console.log(`CaseOps static server listening on ${port}`);
  });
}
