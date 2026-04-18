export const scoreModels = [
  {
    key: "borrowing_capacity_score",
    version: "2026-04-15",
    label: "Capacite d'endettement",
    description:
      "Mesure la marge du foyer pour absorber un futur financement sans desequilibrer le budget.",
    outputScale: {
      min: 0,
      max: 100,
      bands: [
        { label: "fragile", max: 39 },
        { label: "surveiller", max: 64 },
        { label: "solide", max: 100 },
      ],
    },
    factors: [
      {
        key: "debt_ratio",
        label: "Taux d'endettement",
        weight: 0.4,
        input: {
          type: "metric",
          key: "debt_ratio",
        },
        preferredDirection: "lower_is_better",
        normalization: {
          goodAtOrBelow: 0.2,
          badAtOrAbove: 0.4,
        },
        explanation:
          "Le taux d'endettement influence directement la capacite a supporter une mensualite supplementaire.",
      },
      {
        key: "living_remainder",
        label: "Reste a vivre",
        weight: 0.3,
        input: {
          type: "metric",
          key: "living_remainder",
        },
        preferredDirection: "higher_is_better",
        normalization: {
          badAtOrBelow: 300,
          goodAtOrAbove: 1800,
        },
        explanation:
          "Un reste a vivre suffisant laisse une marge de securite et rassure sur la soutenabilite du budget.",
      },
      {
        key: "income_stability_index",
        label: "Stabilite des revenus",
        weight: 0.2,
        input: {
          type: "derived",
          key: "income_stability_index",
        },
        preferredDirection: "higher_is_better",
        normalization: {
          badAtOrBelow: 30,
          goodAtOrAbove: 90,
        },
        explanation:
          "La regularite et la previsibilite des revenus renforcent la robustesse d'un dossier de financement.",
      },
      {
        key: "monthly_savings_capacity",
        label: "Capacite d'epargne",
        weight: 0.1,
        input: {
          type: "metric",
          key: "monthly_savings_capacity",
        },
        preferredDirection: "higher_is_better",
        normalization: {
          badAtOrBelow: 0,
          goodAtOrAbove: 1500,
        },
        explanation:
          "Une capacite d'epargne recurrente soutient la resilience budgetaire et la preparation d'un futur projet.",
      },
    ],
  },
  {
    key: "investment_readiness_score",
    version: "2026-04-15",
    label: "Preparation a l'investissement",
    description:
      "Mesure si le foyer peut envisager de nouveaux investissements sans fragiliser son equilibre court terme.",
    outputScale: {
      min: 0,
      max: 100,
      bands: [
        { label: "premature", max: 44 },
        { label: "progressif", max: 69 },
        { label: "pret", max: 100 },
      ],
    },
    factors: [
      {
        key: "emergency_fund_months",
        label: "Reserve de securite",
        weight: 0.35,
        input: {
          type: "metric",
          key: "emergency_fund_months",
        },
        preferredDirection: "higher_is_better",
        normalization: {
          badAtOrBelow: 1,
          goodAtOrAbove: 6,
        },
        explanation:
          "Une reserve de securite reduit le risque de devoir arbitrer un investissement dans l'urgence.",
      },
      {
        key: "monthly_savings_capacity",
        label: "Surplus investissable",
        weight: 0.25,
        input: {
          type: "metric",
          key: "monthly_savings_capacity",
        },
        preferredDirection: "higher_is_better",
        normalization: {
          badAtOrBelow: 50,
          goodAtOrAbove: 1000,
        },
        explanation:
          "Un surplus mensuel permet d'investir progressivement sans desequilibrer les charges courantes.",
      },
      {
        key: "objective_clarity_score",
        label: "Clarite des objectifs",
        weight: 0.2,
        input: {
          type: "derived",
          key: "objective_clarity_score",
        },
        preferredDirection: "higher_is_better",
        normalization: {
          badAtOrBelow: 20,
          goodAtOrAbove: 80,
        },
        explanation:
          "Des objectifs formules facilitent le choix d'une enveloppe et d'un rythme d'investissement.",
      },
      {
        key: "risk_alignment_score",
        label: "Coherence profil-risque",
        weight: 0.2,
        input: {
          type: "derived",
          key: "risk_alignment_score",
        },
        preferredDirection: "higher_is_better",
        normalization: {
          badAtOrBelow: 30,
          goodAtOrAbove: 85,
        },
        explanation:
          "La preparation a l'investissement depend aussi de l'alignement entre profil declare et structure patrimoniale actuelle.",
      },
    ],
  },
];
