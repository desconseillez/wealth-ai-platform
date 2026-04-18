import { isAppError } from "#shared/errors.js";

import { sendError } from "#api/http/json.js";

export function createRouter() {
  const routes = [];

  return {
    register(method, pattern, handler) {
      routes.push({
        method: method.toUpperCase(),
        pattern,
        handler,
      });
    },

    async handle(request, response, context) {
      const method = (request.method ?? "GET").toUpperCase();
      const url = new URL(request.url ?? "/", "http://localhost");

      for (const route of routes) {
        if (route.method !== method) {
          continue;
        }

        const params = matchPath(route.pattern, url.pathname);

        if (params === null) {
          continue;
        }

        try {
          await route.handler({
            request,
            response,
            params,
            url,
            ...context,
          });
        } catch (error) {
          if (!response.writableEnded) {
            handleRouteError(response, error, context.requestId);
          }
        }

        return;
      }

      sendError(response, 404, {
        code: "not_found",
        message: "Route not found.",
        requestId: context.requestId ?? null,
      });
    },
  };
}

function handleRouteError(response, error, requestId) {
  if (isAppError(error)) {
    sendError(response, error.statusCode, {
      code: error.code,
      message: error.message,
      details: error.details,
      requestId,
    });
    return;
  }

  console.error(`[${requestId ?? "n/a"}]`, error);

  sendError(response, 500, {
    code: "internal_error",
    message: "An unexpected error occurred.",
    requestId,
  });
}

function matchPath(pattern, pathname) {
  const patternSegments = splitPath(pattern);
  const pathnameSegments = splitPath(pathname);

  if (patternSegments.length !== pathnameSegments.length) {
    return null;
  }

  const params = {};

  for (let index = 0; index < patternSegments.length; index += 1) {
    const patternSegment = patternSegments[index];
    const pathSegment = pathnameSegments[index];

    if (patternSegment.startsWith(":")) {
      params[patternSegment.slice(1)] = decodeURIComponent(pathSegment);
      continue;
    }

    if (patternSegment !== pathSegment) {
      return null;
    }
  }

  return params;
}

function splitPath(value) {
  return value.split("/").filter(Boolean);
}
