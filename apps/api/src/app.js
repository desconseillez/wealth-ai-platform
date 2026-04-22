import { randomUUID } from "node:crypto";
import http from "node:http";

import { ActionPlanService } from "#api/application/action-plan-service.js";
import { BilanService } from "#api/application/bilan-service.js";
import { DemoWorkspaceService } from "#api/application/demo-workspace-service.js";
import { HouseholdService } from "#api/application/household-service.js";
import { OnboardingService } from "#api/application/onboarding-service.js";
import { SimulationService } from "#api/application/simulation-service.js";
import { loadConfig } from "#api/config.js";
import { assertAdminAccess } from "#api/http/admin.js";
import { readJsonBody } from "#api/http/body.js";
import { sendJson } from "#api/http/json.js";
import { createRouter } from "#api/http/router.js";
import { applySecurityHeaders } from "#api/http/security.js";
import { tryServeWebApp } from "#api/http/static.js";
import { createPersistence } from "#api/infrastructure/persistence/create-persistence.js";

export function createApp(configOverrides = {}) {
  const config = loadConfig(configOverrides);
  const persistence = createPersistence(config);
  const householdRepository = persistence.repositories.household;
  const bilanRepository = persistence.repositories.bilan;
  const simulationRepository = persistence.repositories.simulation;
  const householdService = new HouseholdService({ repository: householdRepository });
  const bilanService = new BilanService({
    householdRepository,
    bilanRepository,
  });
  const simulationService = new SimulationService({
    householdRepository,
    bilanRepository,
    simulationRepository,
  });
  const actionPlanService = new ActionPlanService({
    householdRepository,
    bilanRepository,
    simulationRepository,
  });
  const onboardingService = new OnboardingService({
    householdService,
    bilanService,
    actionPlanService,
  });
  const demoWorkspaceService = new DemoWorkspaceService({
    config,
    householdService,
    householdRepository,
    bilanService,
    bilanRepository,
    simulationService,
    simulationRepository,
  });
  const router = createRouter();

  const ready = (async () => {
    if (config.autoMigrate) {
      await persistence.migrate();
    } else {
      await persistence.getMigrationState();
    }

    await demoWorkspaceService.bootstrap();
  })().catch(async (error) => {
    try {
      await persistence.close();
    } catch {
      // Closing the adapter is best-effort when bootstrap fails.
    }

    throw error;
  });

  registerRoutes(router);

  const server = http.createServer((request, response) => {
    const requestId = randomUUID();
    response.setHeader("x-request-id", requestId);
    applySecurityHeaders(response, config);

    if (tryServeWebApp({ request, response, config })) {
      return;
    }

    void router.handle(request, response, {
      requestId,
      config,
      persistence,
      householdService,
      bilanService,
      simulationService,
      actionPlanService,
      onboardingService,
      demoWorkspaceService,
    });
  });

  return {
    config,
    persistence,
    server,
    ready,
    async close() {
      if (server.listening) {
        await new Promise((resolve, reject) => {
          server.close((error) => {
            if (error) {
              reject(error);
              return;
            }

            resolve();
          });
        });
      }

      await persistence.close();
    },
  };
}

function registerRoutes(router) {
  router.register("GET", "/health", async ({ response, persistence, config }) => {
    await persistence.assertReady();

    const [migrationState, households, healthDetails] = await Promise.all([
      persistence.getMigrationState(),
      persistence.repositories.household.countHouseholds(),
      persistence.getHealthDetails(),
    ]);

    sendJson(response, 200, {
      data: {
        status: "ok",
        environment: config.nodeEnv,
        database: {
          ...healthDetails,
          appliedMigrations: migrationState.appliedMigrations,
          households,
        },
      },
    });
  });

  router.register("GET", "/api/v1/info", async ({ response, config, persistence }) => {
    sendJson(response, 200, {
      data: {
        service: "wealth-management-platform-api",
        milestone: "milestone-1-bootstrap",
        nodeEnv: config.nodeEnv,
        databaseDriver: persistence.driver,
        webAppPath: "/",
        endpoints: [
          "GET /health",
          "GET /api/v1/info",
          "GET /api/v1/demo-household",
          "POST /api/v1/onboarding/intake",
          "POST /api/v1/households",
          "GET /api/v1/households/:householdId",
          "GET /api/v1/households/:householdId/current-profile",
          "GET /api/v1/households/:householdId/profile-versions",
          "POST /api/v1/households/:householdId/profile-versions",
          "GET /api/v1/households/:householdId/bilans",
          "GET /api/v1/households/:householdId/bilans/latest",
          "POST /api/v1/households/:householdId/bilans",
          "GET /api/v1/households/:householdId/simulations",
          "GET /api/v1/households/:householdId/simulations/:simulationId",
          "POST /api/v1/households/:householdId/simulations",
          "GET /api/v1/households/:householdId/action-plan",
          "GET /",
        ],
      },
    });
  });

  router.register(
    "GET",
    "/api/v1/demo-household",
    async ({ response, demoWorkspaceService }) => {
      const demoWorkspace = await demoWorkspaceService.getDemoWorkspace();

      sendJson(response, 200, { data: demoWorkspace });
    },
  );

  router.register(
    "POST",
    "/api/v1/onboarding/intake",
    async ({ request, response, onboardingService }) => {
      const payload = await readJsonBody(request);
      const workspace = await onboardingService.createGuidedWorkspace(payload);

      sendJson(response, 201, { data: workspace });
    },
  );

  router.register("POST", "/api/v1/households", async ({ request, response, householdService, config }) => {
    assertAdminAccess({ request, config });
    const payload = await readJsonBody(request);
    const household = await householdService.createHousehold(payload);

    sendJson(response, 201, { data: household });
  });

  router.register(
    "GET",
    "/api/v1/households/:householdId",
    async ({ response, params, householdService }) => {
      const household = await householdService.getHousehold(params.householdId);
      sendJson(response, 200, { data: household });
    },
  );

  router.register(
    "GET",
    "/api/v1/households/:householdId/current-profile",
    async ({ response, params, householdService }) => {
      const currentProfile = await householdService.getCurrentProfile(params.householdId);
      sendJson(response, 200, { data: currentProfile });
    },
  );

  router.register(
    "GET",
    "/api/v1/households/:householdId/profile-versions",
    async ({ response, params, householdService }) => {
      const profileVersions = await householdService.listProfileVersions(params.householdId);
      sendJson(response, 200, { data: profileVersions });
    },
  );

  router.register(
    "POST",
    "/api/v1/households/:householdId/profile-versions",
    async ({ request, response, params, householdService, config }) => {
      assertAdminAccess({ request, config });
      const payload = await readJsonBody(request);
      const profileVersion = await householdService.createProfileVersion(params.householdId, payload);

      sendJson(response, 201, { data: profileVersion });
    },
  );

  router.register(
    "GET",
    "/api/v1/households/:householdId/bilans",
    async ({ response, params, bilanService }) => {
      const bilans = await bilanService.listBilans(params.householdId);
      sendJson(response, 200, { data: bilans });
    },
  );

  router.register(
    "GET",
    "/api/v1/households/:householdId/bilans/latest",
    async ({ response, params, bilanService }) => {
      const bilan = await bilanService.getLatestBilan(params.householdId);
      sendJson(response, 200, { data: bilan });
    },
  );

  router.register(
    "POST",
    "/api/v1/households/:householdId/bilans",
    async ({ request, response, params, bilanService, config }) => {
      assertAdminAccess({ request, config });
      const bilan = await bilanService.generateBilan(params.householdId);
      sendJson(response, 201, { data: bilan });
    },
  );

  router.register(
    "GET",
    "/api/v1/households/:householdId/action-plan",
    async ({ response, params, actionPlanService }) => {
      const actionPlan = await actionPlanService.getActionPlan(params.householdId);
      sendJson(response, 200, { data: actionPlan });
    },
  );

  router.register(
    "GET",
    "/api/v1/households/:householdId/simulations",
    async ({ response, params, simulationService }) => {
      const simulations = await simulationService.listSimulations(params.householdId);
      sendJson(response, 200, { data: simulations });
    },
  );

  router.register(
    "GET",
    "/api/v1/households/:householdId/simulations/:simulationId",
    async ({ response, params, simulationService }) => {
      const simulation = await simulationService.getSimulation(
        params.householdId,
        params.simulationId,
      );
      sendJson(response, 200, { data: simulation });
    },
  );

  router.register(
    "POST",
    "/api/v1/households/:householdId/simulations",
    async ({ request, response, params, simulationService }) => {
      const payload = await readJsonBody(request);
      const simulation = await simulationService.createSimulation(params.householdId, payload);

      sendJson(response, 201, { data: simulation });
    },
  );
}
