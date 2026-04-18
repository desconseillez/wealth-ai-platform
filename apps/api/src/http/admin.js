import { AppError } from "#shared/errors.js";

export function assertAdminAccess({ request, config }) {
  if (!config.protectAdminEndpoints) {
    return;
  }

  const requestToken = normalizeHeaderValue(request.headers["x-admin-token"]);

  if (!config.adminToken || requestToken !== config.adminToken) {
    throw new AppError(
      "This endpoint is disabled on the public environment. Use an admin token to access it.",
      {
        code: "admin_access_required",
        statusCode: 403,
      },
    );
  }
}

function normalizeHeaderValue(value) {
  if (Array.isArray(value)) {
    return normalizeHeaderValue(value[0]);
  }

  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
}
