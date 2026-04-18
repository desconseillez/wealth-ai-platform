const DEMO_PROFILE_PAYLOAD = {
  source: "system_import",
  changeReason: "Production demo bootstrap",
  patch: {
    household: {
      maritalStatus: "married",
      taxResidency: "FR",
      adultsCount: 2,
      dependentsCount: 1,
      housingStatus: "owner",
    },
    employment: {
      primaryStatus: "employee",
      incomeStability: "stable",
    },
    incomes: {
      salaryNetMonthly: 5200,
      selfEmployedNetMonthly: 0,
      rentalNetMonthly: 350,
      pensionNetMonthly: 0,
      benefitsNetMonthly: 0,
      otherNetMonthly: 150,
    },
    expenses: {
      housingMonthly: 1250,
      livingMonthly: 980,
      insuranceMonthly: 140,
      transportMonthly: 220,
      educationMonthly: 120,
      taxesMonthly: 280,
      leisureMonthly: 200,
      subscriptionsMonthly: 45,
      otherMonthly: 110,
    },
    assets: {
      checkingBuffer: 2500,
      cashSavings: 14000,
      financialInvestments: 21000,
      retirement: 12000,
      realEstate: 180000,
      crypto: 1500,
      businessEquity: 0,
      otherAssets: 0,
    },
    liabilities: {
      mortgageBalance: 128000,
      consumerDebtBalance: 0,
      otherDebtBalance: 0,
      mortgagePaymentMonthly: 890,
      consumerDebtPaymentMonthly: 0,
      otherDebtPaymentMonthly: 0,
    },
    objectives: {
      emergencyFundTargetMonths: 6,
      investmentHorizonYears: 10,
      targetMonthlySavings: 1000,
      priorities: ["emergency_fund", "long_term_investing"],
    },
    riskProfile: {
      level: "balanced",
    },
  },
};

const DEMO_SIMULATION_PAYLOAD = {
  label: "Reduction loisirs demo",
  scenarioKey: "expense_reduction",
  inputs: {
    expenseField: "leisureMonthly",
    monthlyReduction: 80,
  },
};

export class DemoWorkspaceService {
  constructor({
    config,
    householdService,
    householdRepository,
    bilanService,
    bilanRepository,
    simulationService,
    simulationRepository,
  }) {
    this.config = config;
    this.householdService = householdService;
    this.householdRepository = householdRepository;
    this.bilanService = bilanService;
    this.bilanRepository = bilanRepository;
    this.simulationService = simulationService;
    this.simulationRepository = simulationRepository;
  }

  async bootstrap() {
    if (!this.config.bootstrapDemo) {
      return { available: false };
    }

    let householdAggregate = await this.householdService.getHouseholdByReference(
      this.config.demoHousehold.reference,
    );

    if (!householdAggregate) {
      householdAggregate = await this.householdService.createHousehold({
        reference: this.config.demoHousehold.reference,
        label: this.config.demoHousehold.label,
        ownerEmail: this.config.demoHousehold.ownerEmail,
      });
    }

    const householdId = householdAggregate.household.id;
    let currentProfile = await this.householdRepository.getCurrentProfileVersion(householdId);

    if (!currentProfile) {
      await this.householdService.createProfileVersion(householdId, DEMO_PROFILE_PAYLOAD);
      currentProfile = await this.householdRepository.getCurrentProfileVersion(householdId);
    }

    const latestBilan = await this.bilanRepository.getLatestBilanSnapshot(householdId);

    if (!latestBilan || latestBilan.profileVersionId !== currentProfile.id) {
      await this.bilanService.generateBilan(householdId);
    }

    const simulations = await this.simulationRepository.listSimulationRuns(householdId);

    if (simulations.length === 0) {
      await this.simulationService.createSimulation(householdId, DEMO_SIMULATION_PAYLOAD);
    }

    return this.getDemoWorkspace();
  }

  async getDemoWorkspace() {
    if (!this.config.bootstrapDemo) {
      return {
        available: false,
      };
    }

    const householdAggregate = await this.householdService.getHouseholdByReference(
      this.config.demoHousehold.reference,
    );

    if (!householdAggregate) {
      return {
        available: false,
      };
    }

    return {
      available: true,
      household: {
        id: householdAggregate.household.id,
        reference: householdAggregate.household.reference,
        label: householdAggregate.household.label,
      },
      currentProfileVersion: householdAggregate.currentProfileVersion,
      currentProfileUpdatedAt: householdAggregate.currentProfileUpdatedAt,
      action: {
        title: "Ouvrir la demo",
        description: "Charge un foyer complet avec bilan, plan d'action et simulation d'exemple.",
      },
    };
  }
}
