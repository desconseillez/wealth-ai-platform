import { AppError } from "#shared/errors.js";

export class OnboardingService {
  constructor({
    householdService,
    bilanService,
    actionPlanService,
  }) {
    this.householdService = householdService;
    this.bilanService = bilanService;
    this.actionPlanService = actionPlanService;
  }

  async createGuidedWorkspace(payload) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new AppError("Onboarding payload must be a JSON object.", {
        code: "invalid_onboarding_payload",
        statusCode: 422,
      });
    }

    if (!payload.ownerEmail) {
      throw new AppError("ownerEmail is required to create a guided profile.", {
        code: "missing_owner_email",
        statusCode: 422,
      });
    }

    if (!payload.patch || typeof payload.patch !== "object" || Array.isArray(payload.patch)) {
      throw new AppError("patch is required to create a guided profile.", {
        code: "missing_profile_patch",
        statusCode: 422,
      });
    }

    const householdAggregate = await this.householdService.createHousehold({
      label: payload.label,
      ownerEmail: payload.ownerEmail,
    });
    const householdId = householdAggregate.household.id;

    await this.householdService.createProfileVersion(householdId, {
      source: payload.source ?? "user_declared",
      createdByEmail: payload.ownerEmail,
      changeReason: payload.changeReason ?? "Guided onboarding",
      patch: payload.patch,
    });

    const [household, bilan] = await Promise.all([
      this.householdService.getHousehold(householdId),
      this.bilanService.generateBilan(householdId),
    ]);
    const actionPlan = await this.actionPlanService.getActionPlan(householdId);

    return {
      household,
      bilan,
      actionPlan,
      simulations: [],
      meta: {
        workflow: "guided_onboarding_v1",
        householdId,
      },
    };
  }
}
