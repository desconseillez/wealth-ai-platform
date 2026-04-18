import { AppError } from "#shared/errors.js";

export async function readJsonBody(request, { maxBytes = 1_000_000 } = {}) {
  const contentType = request.headers["content-type"] ?? "";
  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of request) {
    totalBytes += chunk.length;

    if (totalBytes > maxBytes) {
      throw new AppError("Request body is too large.", {
        code: "payload_too_large",
        statusCode: 413,
      });
    }

    chunks.push(chunk);
  }

  if (chunks.length === 0) {
    return null;
  }

  if (!contentType.includes("application/json")) {
    throw new AppError("This endpoint expects 'application/json'.", {
      code: "unsupported_media_type",
      statusCode: 415,
    });
  }

  const rawBody = Buffer.concat(chunks).toString("utf8");

  try {
    return JSON.parse(rawBody);
  } catch {
    throw new AppError("Request body contains invalid JSON.", {
      code: "invalid_json",
      statusCode: 400,
    });
  }
}
