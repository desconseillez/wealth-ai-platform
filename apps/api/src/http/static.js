import fs from "node:fs";
import path from "node:path";

const WEB_ASSET_MAP = new Map([
  ["/", "index.html"],
  ["/app/main.js", "main.js"],
  ["/app/api-client.js", "api-client.js"],
  ["/app/presenters.js", "presenters.js"],
  ["/app/styles.css", "styles.css"],
]);

const CONTENT_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

export function tryServeWebApp({ request, response, config }) {
  const method = (request.method ?? "GET").toUpperCase();

  if (!["GET", "HEAD"].includes(method)) {
    return false;
  }

  const url = new URL(request.url ?? "/", "http://localhost");
  const relativeFilePath = WEB_ASSET_MAP.get(url.pathname);

  if (!relativeFilePath) {
    return false;
  }

  const absolutePath = path.join(config.webAppDir, relativeFilePath);

  if (!fs.existsSync(absolutePath)) {
    return false;
  }

  const body = fs.readFileSync(absolutePath);
  const extension = path.extname(absolutePath);
  const contentType = CONTENT_TYPES[extension] ?? "application/octet-stream";

  response.writeHead(200, {
    "cache-control": "no-store",
    "content-length": body.byteLength,
    "content-type": contentType,
  });

  if (method === "HEAD") {
    response.end();
    return true;
  }

  response.end(body);
  return true;
}
