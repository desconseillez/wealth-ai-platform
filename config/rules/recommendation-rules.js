export const recommendationRules = [
  {
    key: "build_emergency_fund",
    version: "2026-04-15",
    title: "Prioriser l'epargne de securite",
    category: "liquidity",
    priority: "high",
    rationale:
      "La reserve de securite actuelle reste inferieure a la cible declaree, ce qui limite la resilience du foyer en cas d'alea.",
    conditions: {
      all: [
        {
          source: {
            type: "metric",
            key: "emergency_fund_months",
          },
          operator: "lt",
          expected: {
            type: "profile",
            path: "objectives.emergencyFundTargetMonths",
          },
        },
      ],
    },
    evidence: [
      { type: "metric", key: "emergency_fund_months" },
      { type: "profile", path: "objectives.emergencyFundTargetMonths", label: "Objectif de reserve" },
      { type: "metric", key: "monthly_savings_capacity" },
    ],
    actions: [
      {
        label: "Affecter en priorite une partie de la capacite d'epargne au matelas de securite",
        expectedEffect: "Ameliore la resilience du foyer face aux aleas de court terme",
      },
      {
        label: "Eviter de mobiliser les actifs liquides pour de nouveaux projets tant que la cible n'est pas atteinte",
        expectedEffect: "Limite le risque de tension de tresorerie",
      },
    ],
  },
  {
    key: "stabilize_budget",
    version: "2026-04-15",
    title: "Redonner de la marge au budget mensuel",
    category: "budget",
    priority: "high",
    rationale:
      "Le budget disponible reste insuffisant au regard de la situation actuelle ou de l'objectif d'epargne declare.",
    conditions: {
      any: [
        {
          source: {
            type: "metric",
            key: "monthly_savings_capacity",
          },
          operator: "lt",
          expected: 0,
        },
        {
          all: [
            {
              source: {
                type: "profile",
                path: "objectives.targetMonthlySavings",
              },
              operator: "gt",
              expected: 0,
            },
            {
              source: {
                type: "metric",
                key: "monthly_savings_capacity",
              },
              operator: "lt",
              expected: {
                type: "profile",
                path: "objectives.targetMonthlySavings",
              },
            },
          ],
        },
      ],
    },
    evidence: [
      { type: "metric", key: "monthly_savings_capacity" },
      { type: "metric", key: "living_remainder" },
      { type: "profile", path: "objectives.targetMonthlySavings", label: "Objectif d'epargne mensuel" },
    ],
    actions: [
      {
        label: "Identifier les charges mensuelles les plus compressibles avant d'engager un nouveau projet",
        expectedEffect: "Augmente le surplus mensuel et le reste a vivre",
      },
      {
        label: "Recaler l'objectif d'epargne ou le calendrier des projets si la marge actuelle reste trop faible",
        expectedEffect: "Reduit le risque de surcontrainte budgetaire",
      },
    ],
  },
  {
    key: "improve_borrowing_capacity",
    version: "2026-04-15",
    title: "Ameliorer la capacite d'endettement",
    category: "debt",
    priority: "high",
    rationale:
      "Le dossier de financement reste a consolider avant d'envisager une nouvelle mensualite dans de bonnes conditions.",
    conditions: {
      all: [
        {
          source: {
            type: "score",
            key: "borrowing_capacity_score",
          },
          operator: "lt",
          expected: 60,
        },
        {
          any: [
            {
              source: {
                type: "metric",
                key: "debt_ratio",
              },
              operator: "gte",
              expected: 0.3,
            },
            {
              source: {
                type: "metric",
                key: "living_remainder",
              },
              operator: "lt",
              expected: 1200,
            },
            {
              source: {
                type: "metric",
                key: "monthly_savings_capacity",
              },
              operator: "lt",
              expected: 500,
            },
          ],
        },
      ],
    },
    evidence: [
      { type: "score", key: "borrowing_capacity_score" },
      { type: "metric", key: "debt_ratio" },
      { type: "metric", key: "living_remainder" },
      { type: "metric", key: "monthly_savings_capacity" },
    ],
    actions: [
      {
        label: "Reduire les charges recurrentes les plus compressibles ou desendetter une ligne couteuse avant un nouveau projet",
        expectedEffect: "Ameliore le ratio d'endettement et la marge budgetaire",
      },
      {
        label: "Reporter un nouveau financement tant que le score reste en zone fragile",
        expectedEffect: "Limite le risque de refus ou de tension budgetaire",
      },
    ],
  },
  {
    key: "pea_vs_life_insurance",
    version: "2026-04-15",
    title: "Comparer PEA et assurance-vie",
    category: "investment",
    priority: "medium",
    rationale:
      "Le foyer semble disposer d'une base suffisante pour engager un premier arbitrage simple entre enveloppes d'investissement.",
    conditions: {
      all: [
        {
          source: {
            type: "score",
            key: "investment_readiness_score",
          },
          operator: "gte",
          expected: 60,
        },
        {
          source: {
            type: "profile",
            path: "objectives.investmentHorizonYears",
          },
          operator: "gte",
          expected: 5,
        },
        {
          source: {
            type: "metric",
            key: "emergency_fund_months",
          },
          operator: "gte",
          expected: 3,
        },
      ],
    },
    evidence: [
      { type: "score", key: "investment_readiness_score" },
      { type: "profile", path: "objectives.investmentHorizonYears", label: "Horizon d'investissement" },
      { type: "profile", path: "riskProfile.level", label: "Profil de risque" },
      { type: "metric", key: "emergency_fund_months" },
    ],
    actions: [
      {
        label: "Comparer le PEA pour la poche actions de long terme",
        expectedEffect: "Evalue l'interet d'une enveloppe orientee actions sur horizon long",
      },
      {
        label: "Comparer l'assurance-vie pour la souplesse des supports et la polyvalence patrimoniale",
        expectedEffect: "Aide a arbitrer entre flexibilite, liquidite et objectifs patrimoniaux",
      },
    ],
  },
  {
    key: "rebalance_concentration",
    version: "2026-04-15",
    title: "Surveiller la concentration patrimoniale",
    category: "allocation",
    priority: "medium",
    rationale:
      "Une concentration trop marquee sur une seule poche peut fragiliser la diversification globale du patrimoine.",
    conditions: {
      any: [
        {
          source: {
            type: "metric",
            key: "allocation_real_estate_share",
          },
          operator: "gte",
          expected: 0.7,
        },
        {
          source: {
            type: "metric",
            key: "allocation_crypto_share",
          },
          operator: "gte",
          expected: 0.1,
        },
      ],
    },
    evidence: [
      { type: "metric", key: "allocation_real_estate_share" },
      { type: "metric", key: "allocation_crypto_share" },
      { type: "metric", key: "net_worth" },
    ],
    actions: [
      {
        label: "Verifier si la concentration actuelle reste volontaire et compatible avec les objectifs du foyer",
        expectedEffect: "Clarifie le niveau de risque de concentration accepte",
      },
      {
        label: "Etudier une diversification progressive des futurs flux d'epargne",
        expectedEffect: "Ameliore l'equilibre patrimonial dans le temps",
      },
    ],
  },
];
