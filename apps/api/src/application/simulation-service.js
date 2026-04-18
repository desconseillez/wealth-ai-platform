import { randomUUID } from "node:crypto";

import { buildBilanEvaluation } from "#api/application/bilan-runtime.js";
import { runSimulation } from "#sim/index.js";
import { AppError } from "#shared/errors.js";

export class SimulationService {
  constructor({
    householdRepository,
    bilanRepository,
    simulationRepository,
    clock = () => new Date().toISOString(),
    createId = () => randomUUID(),
  }) {
    this.householdRepository = householdRepository;
    this.bilanRepository = bilanRepository;
    this.simulationRepository = simulationRepository;
    this.clock = clock;
    this.createId = createId;
  }

  async createSimulation(householdId, payload) {
    await this.ensureHouseholdExists(householdId);

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new AppError("Simulation payload must be a JSON object.", {
        code: "invalid_simulation_payload",
        statusCode: 422,
      });
    }

    if (!payload.scenarioKey) {
      throw new AppError("scenarioKey is required to run a simulation.", {
        code: "missing_simulation_scenario",
        statusCode: 422,
      });
    }

    const currentProfile = await this.householdRepository.getCurrentProfileVersion(householdId);

    if (!currentProfile) {
      throw new AppError("A current profile version is required before running a simulation.", {
        code: "profile_not_found",
        statusCode: 404,
      });
    }

    const baseBilan = await this.bilanRepository.getLatestBilanSnapshot(householdId);

    if (!baseBilan) {
      throw new AppError("Generate a bilan before running simulations.", {
        code: "base_bilan_required",
        statusCode: 409,
      });
    }

    if (baseBilan.profileVersionId !== currentProfile.id) {
      throw new AppError(
        "The latest bilan does not match the current profile version. Generate a fresh bilan first.",
        {
          code: "base_bilan_outdated",
          statusCode: 409,
        },
      );
    }

    let simulation;

    try {
      simulation = runSimulation({
        scenarioKey: payload.scenarioKey,
        profile: currentProfile.data,
        baseBilan,
        inputs: payload.inputs ?? {},
        evaluateProfile: (profileData) => buildBilanEvaluation(profileData),
      });
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError(error.message, {
        code: "invalid_simulation_inputs",
        statusCode: 422,
      });
    }
    const now = this.clock();

    const savedSimulation = await this.simulationRepository.createSimulationRun({
      id: this.createId(),
      householdId,
      profileVersionId: currentProfile.id,
      baseBilanSnapshotId: baseBilan.id,
      scenarioKey: simulation.scenarioKey,
      label: payload.label ?? simulation.label,
      engineVersion: simulation.engineVersion,
      inputFingerprint: currentProfile.dataHash,
      inputs: simulation.inputs,
      assumptions: simulation.assumptions,
      summary: simulation.summary,
      result: simulation.result,
      createdAt: now,
    });

    return serializeSimulation(savedSimulation);
  }

  async listSimulations(householdId) {
    await this.ensureHouseholdExists(householdId);

    const simulations = await this.simulationRepository.listSimulationPreviews(householdId);

    return simulations
      .map((simulation) => serializeSimulationPreview(simulation));
  }

  async getSimulation(householdId, simulationId) {
    await this.ensureHouseholdExists(householdId);

    const simulation = await this.simulationRepository.getSimulationRunById(householdId, simulationId);

    if (!simulation) {
      throw new AppError("Simulation not found.", {
        code: "simulation_not_found",
        statusCode: 404,
      });
    }

    return serializeSimulation(simulation);
  }

  async ensureHouseholdExists(householdId) {
    const household = await this.householdRepository.findHouseholdById(householdId);

    if (!household) {
      throw new AppError("Household not found.", {
        code: "household_not_found",
        statusCode: 404,
      });
    }

    return household;
  }
}

function serializeSimulation(simulation) {
  return {
    id: simulation.id,
    householdId: simulation.householdId,
    profileVersionId: simulation.profileVersionId,
    baseBilanSnapshotId: simulation.baseBilanSnapshotId,
    scenarioKey: simulation.scenarioKey,
    label: simulation.label,
    engineVersion: simulation.engineVersion,
    inputFingerprint: simulation.inputFingerprint,
    inputs: simulation.inputs,
    assumptions: simulation.assumptions,
    summary: simulation.summary,
    result: simulation.result,
    createdAt: simulation.createdAt,
  };
}

function serializeSimulationPreview(simulation) {
  return {
    id: simulation.id,
    householdId: simulation.householdId,
    profileVersionId: simulation.profileVersionId,
    baseBilanSnapshotId: simulation.baseBilanSnapshotId,
    scenarioKey: simulation.scenarioKey,
    label: simulation.label,
    engineVersion: simulation.engineVersion,
    inputFingerprint: simulation.inputFingerprint,
    summary: simulation.summary,
    createdAt: simulation.createdAt,
  };
}
