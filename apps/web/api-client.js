export function createApiClient(baseUrl = window.location.origin) {
  return {
    getDemoWorkspace() {
      return getJson(`${baseUrl}/api/v1/demo-household`);
    },
    createGuidedWorkspace(payload) {
      return sendJson(`${baseUrl}/api/v1/onboarding/intake`, {
        method: "POST",
        body: JSON.stringify(payload),
        headers: {
          "content-type": "application/json",
        },
      });
    },
    getHousehold(householdId) {
      return getJson(`${baseUrl}/api/v1/households/${encodeURIComponent(householdId)}`);
    },
    getLatestBilan(householdId) {
      return getJson(`${baseUrl}/api/v1/households/${encodeURIComponent(householdId)}/bilans/latest`);
    },
    getActionPlan(householdId) {
      return getJson(`${baseUrl}/api/v1/households/${encodeURIComponent(householdId)}/action-plan`);
    },
    listSimulations(householdId) {
      return getJson(`${baseUrl}/api/v1/households/${encodeURIComponent(householdId)}/simulations`);
    },
    getSimulation(householdId, simulationId) {
      return getJson(
        `${baseUrl}/api/v1/households/${encodeURIComponent(householdId)}/simulations/${encodeURIComponent(simulationId)}`,
      );
    },
    createSimulation(householdId, payload) {
      return sendJson(`${baseUrl}/api/v1/households/${encodeURIComponent(householdId)}/simulations`, {
        method: "POST",
        body: JSON.stringify(payload),
        headers: {
          "content-type": "application/json",
        },
      });
    },
  };
}

async function getJson(url) {
  const response = await fetch(url);
  return handleResponse(response);
}

async function sendJson(url, options) {
  const response = await fetch(url, options);
  return handleResponse(response);
}

async function handleResponse(response) {
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.error?.message ?? "Une erreur est survenue.");
  }

  return payload.data;
}
