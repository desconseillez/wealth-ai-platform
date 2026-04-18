import { buildActionPlan } from "#plan/index.js";
import { AppError } from "#shared/errors.js";

export class ActionPlanService {
  constructor({
    householdRepository,
    bilanRepository,
    simulationRepository,
    clock = () => new Date().toISOString(),
  }) {
    this.householdRepository = householdRepository;
    this.bilanRepository = bilanRepository;
    this.simulationRepository = simulationRepository;
    this.clock = clock;
  }

  async getActionPlan(householdId) {
    await this.ensureHouseholdExists(householdId);

    const latestBilan = await this.bilanRepository.getLatestBilanSnapshot(householdId);

    if (!latestBilan) {
      throw new AppError("Generate a bilan before requesting an action plan.", {
        code: "base_bilan_required",
        statusCode: 409,
      });
    }

    const simulationRuns = await this.simulationRepository.listSimulationRuns(householdId);
    const simulations = simulationRuns
      .filter(
        (simulation) =>
          simulation.profileVersionId === latestBilan.profileVersionId &&
          simulation.baseBilanSnapshotId === latestBilan.id,
      );

    return buildActionPlan({
      householdId,
      bilan: latestBilan,
      simulations,
      generatedAt: this.clock(),
    });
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
