export function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });

  response.end(JSON.stringify(payload, null, 2));
}

export function sendError(response, statusCode, error) {
  sendJson(response, statusCode, { error });
}
