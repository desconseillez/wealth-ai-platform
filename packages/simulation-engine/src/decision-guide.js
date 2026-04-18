export function buildDecisionGuide({
  scenarioKey,
  profile,
  baseBilan,
  inputs,
  assumptions,
  summary,
  options,
}) {
  const enrichedOptions = options.map((option) => ({
    ...option,
    interpretation: buildOptionInterpretation({
      scenarioKey,
      profile,
      baseBilan,
      inputs,
      option,
      options,
    }),
  }));
  const decisionGuide = buildScenarioDecisionGuide({
    scenarioKey,
    profile,
    baseBilan,
    inputs,
    summary,
    options: enrichedOptions,
  });
  const pedagogy = buildPedagogy({
    scenarioKey,
    assumptions,
  });

  return {
    options: enrichedOptions,
    decisionGuide,
    pedagogy,
  };
}

function buildOptionInterpretation({ scenarioKey, profile, baseBilan, inputs, option, options }) {
  switch (scenarioKey) {
    case "expense_reduction":
      return buildExpenseReductionInterpretation({ profile, baseBilan, option });
    case "prepayment_vs_investment":
      return buildPrepaymentVsInvestmentInterpretation({ profile, inputs, option });
    case "pea_vs_life_insurance":
      return buildPeaVsLifeInsuranceInterpretation({ profile, inputs, option, options });
    default:
      throw new Error(`Unsupported decision guide scenario '${scenarioKey}'.`);
  }
}

function buildScenarioDecisionGuide({ scenarioKey, profile, baseBilan, inputs, summary, options }) {
  switch (scenarioKey) {
    case "expense_reduction":
      return buildExpenseReductionDecisionGuide({
        profile,
        baseBilan,
        summary,
        option: options[0],
      });
    case "prepayment_vs_investment":
      return buildPrepaymentVsInvestmentDecisionGuide({
        profile,
        baseBilan,
        inputs,
        summary,
        options,
      });
    case "pea_vs_life_insurance":
      return buildPeaVsLifeInsuranceDecisionGuide({
        profile,
        baseBilan,
        inputs,
        summary,
        options,
      });
    default:
      throw new Error(`Unsupported decision guide scenario '${scenarioKey}'.`);
  }
}

function buildExpenseReductionInterpretation({ profile, baseBilan, option }) {
  const savingsDelta = getMetricDelta(option, "monthly_savings_capacity");
  const livingDelta = getMetricDelta(option, "living_remainder");
  const emergencyAfter = getMetricAfter(option, "emergency_fund_months");
  const targetEmergency = profile.objectives.emergencyFundTargetMonths;
  const removedAlerts = option.comparison.recommendationImpact.removed.map((item) => item.title);

  return {
    meaning:
      `Cette option transforme une baisse de charges en marge mensuelle immediate. ` +
      `Dans votre cas, elle ajoute ${formatCurrency(savingsDelta)} de capacite d'epargne ` +
      `et ${formatCurrency(livingDelta)} de reste a vivre.`,
    preferableWhen: [
      "vous cherchez un levier rapide pour desserrer le budget",
      "vous voulez renforcer d'abord la reserve de securite",
      "vous preferez une action concrete sans prendre de risque de marche",
    ],
    advantages: compactList([
      `amelioration immediate de la marge mensuelle (+${formatCurrency(savingsDelta)} / mois)`,
      emergencyAfter < targetEmergency
        ? `contribue a rapprocher la reserve de securite de l'objectif de ${targetEmergency} mois`
        : "renforce une situation deja plus confortable sur le plan budgetaire",
      removedAlerts.length > 0
        ? `peut faire disparaitre certaines alertes : ${formatTitleList(removedAlerts)}`
        : "agit sans mobiliser d'epargne ni modifier votre structure patrimoniale",
    ]),
    drawbacks: [
      "ne change ni la dette ni la trajectoire de patrimoine de long terme",
      "demande de tenir la baisse de depense dans la duree",
    ],
    risks: [
      "la baisse de charges peut etre surestimee ou difficile a maintenir",
      "une depense coupee sur un poste peut reapparaitre ailleurs si elle est mal arbitree",
    ],
  };
}

function buildPrepaymentVsInvestmentInterpretation({ profile, inputs, option }) {
  const targetEmergency = profile.objectives.emergencyFundTargetMonths;
  const emergencyAfter = getMetricAfter(option, "emergency_fund_months");
  const debtRatioAfter = getMetricAfter(option, "debt_ratio");

  if (option.key === "prepayment") {
    return {
      meaning:
        `Cette option transforme une partie de votre liquidite en baisse de charge fixe. ` +
        `Elle vise surtout le confort budgetaire et la reduction de l'endettement courant.`,
      preferableWhen: [
        "vous voulez reduire une mensualite plutot que chercher du rendement",
        "votre endettement pese encore sur vos arbitrages",
        "votre horizon est plutot court ou votre profil est prudent",
      ],
      advantages: compactList([
        `mensualite liberee : ${formatCurrency(option.projections.monthlyPaymentSaved)} / mois`,
        `taux d'endettement apres simulation : ${formatPercent(debtRatioAfter)}`,
        emergencyAfter >= targetEmergency
          ? "la reserve de securite reste a un niveau plus acceptable apres l'operation"
          : null,
      ]),
      drawbacks: [
        "le capital utilise devient moins liquide",
        "le potentiel de valeur future peut rester inferieur a l'option investissement",
      ],
      risks: compactList([
        emergencyAfter < targetEmergency
          ? `l'operation peut fragiliser la tresorerie si votre reserve reste sous ${targetEmergency} mois`
          : null,
        "la simulation ne tient pas compte des penalites ou des conditions reelles du credit",
      ]),
    };
  }

  return {
    meaning:
      `Cette option conserve la dette actuelle et cherche a transformer votre capital disponible ` +
      `en patrimoine financier futur. Elle privilegie la logique de capitalisation.`,
    preferableWhen: [
      "votre budget courant est deja assez stable",
      "vous avez un horizon long pour laisser travailler le capital",
      "vous acceptez qu'une partie du resultat depenne des hypotheses de rendement",
    ],
    advantages: [
      `valeur future projetee : ${formatCurrency(option.projections.projectedFutureValue)}`,
      `gain projete : ${formatCurrency(option.projections.projectedGain)}`,
      "peut servir une logique patrimoniale de long terme sans changer votre organisation de dette",
    ],
    drawbacks: [
      "ne reduit pas vos mensualites ni votre charge fixe a court terme",
      "consomme la meme liquidite que l'option remboursement anticipe",
    ],
    risks: compactList([
      emergencyAfter < targetEmergency
        ? `la reserve de securite peut devenir trop courte apres mobilisation du capital`
        : null,
      "le rendement reel peut etre tres different de l'hypothese de simulation",
      "la fiscalite, les frais et la volatilite ne sont pas integres en v1",
    ]),
  };
}

function buildPeaVsLifeInsuranceInterpretation({ profile, inputs, option, options }) {
  const otherOption = options.find((candidate) => candidate.key !== option.key) ?? null;
  const valueGap = otherOption
    ? option.projections.projectedFutureValue - otherOption.projections.projectedFutureValue
    : 0;

  if (option.key === "pea") {
    return {
      meaning:
        `Cette option privilegie la croissance du capital a long terme, avec une hypothese ` +
        `de rendement plus ambitieuse dans le cadre simplifie du MVP.`,
      preferableWhen: [
        "vous avez un horizon d'investissement long",
        "vous cherchez d'abord la progression du capital",
        "votre profil est plutot balance ou dynamique",
      ],
      advantages: compactList([
        `valeur future projetee : ${formatCurrency(option.projections.projectedFutureValue)}`,
        `gain projete : ${formatCurrency(option.projections.projectedGain)}`,
        valueGap > 0 ? `projection superieure de ${formatCurrency(valueGap)} a l'autre option` : null,
      ]),
      drawbacks: [
        "ne cree pas plus de marge budgetaire que l'autre enveloppe",
        "le resultat depend fortement de l'hypothese de rendement retenue",
      ],
      risks: [
        "la trajectoire reelle peut etre plus volatile et moins lineaire que la projection",
        "la fiscalite propre a l'enveloppe et les frais ne sont pas modelises dans cette v1",
      ],
    };
  }

  return {
    meaning:
      `Cette option retient une trajectoire de capital plus prudente dans notre modele, ` +
      `pour un effort d'epargne identique au PEA.`,
    preferableWhen: [
      "vous privilegiez une hypothese de progression plus prudente",
      "votre tolerance au risque est plus limitee",
      "vous voulez tester une enveloppe d'investissement moins agressive dans le MVP",
    ],
    advantages: compactList([
      `valeur future projetee : ${formatCurrency(option.projections.projectedFutureValue)}`,
      `gain projete : ${formatCurrency(option.projections.projectedGain)}`,
      profile.riskProfile.level === "prudent"
        ? "coherente avec un profil prudent dans ce modele simplifie"
        : null,
    ]),
    drawbacks: compactList([
      valueGap < 0
        ? `projection inferieure de ${formatCurrency(Math.abs(valueGap))} a l'autre option`
        : "la valeur future projetee peut etre plus basse que l'autre enveloppe",
      "ne change pas l'effort mensuel d'epargne",
    ]),
    risks: [
      "la fiscalite, les frais de contrat et les specificites reelles d'enveloppe ne sont pas integres",
      "une hypothese plus prudente ne garantit pas un meilleur choix si vos objectifs sont tres long terme",
    ],
  };
}

function buildExpenseReductionDecisionGuide({ profile, baseBilan, summary, option }) {
  const budgetScore = getBaseScore(baseBilan, "budget_stability_score");
  const emergencyMonths = getBaseMetric(baseBilan, "emergency_fund_months");
  const targetEmergency = profile.objectives.emergencyFundTargetMonths;
  const savingsDelta = getMetricDelta(option, "monthly_savings_capacity");

  return {
    meaning:
      "Cette simulation sert surtout a verifier si un effort de pilotage budgetaire peut regler une partie du probleme avant d'envisager des arbitrages plus complexes.",
    recommendedOption: {
      key: option.key,
      label: option.label,
      why:
        `Je recommande cette option car elle ameliore immediatement votre capacite d'epargne de ${formatCurrency(savingsDelta)} par mois ` +
        `sans mobiliser de capital ni ajouter de risque patrimonial.`,
      bestFor: compactList([
        budgetScore < 60 ? "foyer dont la marge budgetaire reste encore serree" : null,
        emergencyMonths < targetEmergency
          ? "profil qui doit d'abord reconstituer sa reserve de securite"
          : null,
        profile.riskProfile.level === "prudent"
          ? "profil prudent qui cherche une action simple et reversible"
          : "profil qui veut reprendre la main sur ses charges avant d'investir",
      ]),
      lessSuitableFor: [
        "situation deja tres confortable ou le vrai sujet est plutot l'allocation du patrimoine",
        "foyer qui ne peut pas tenir la baisse de depense dans le temps",
      ],
      watchpoints: [
        "verifier que la baisse de charge visee est realiste poste par poste",
        "isoler l'economie reelle pour eviter qu'elle se dilue dans les autres depenses",
      ],
      nextSteps: [
        "valider concretement le poste de charge a reduire",
        `affecter la marge liberee de ${formatCurrency(savingsDelta)} / mois a l'objectif prioritaire`,
        "recalculer un bilan apres quelques mois de depenses observees",
      ],
    },
  };
}

function buildPrepaymentVsInvestmentDecisionGuide({
  profile,
  baseBilan,
  inputs,
  summary,
  options,
}) {
  const prepaymentOption = findRequiredOption(options, "prepayment");
  const investmentOption = findRequiredOption(options, "investment");
  const targetEmergency = profile.objectives.emergencyFundTargetMonths;
  const baseEmergencyMonths = getBaseMetric(baseBilan, "emergency_fund_months");
  const budgetScore = getBaseScore(baseBilan, "budget_stability_score");
  const investmentScore = getBaseScore(baseBilan, "investment_readiness_score");
  const debtRatio = baseBilan.summary.keyNumbers.debtRatio;
  let prepaymentScore = 0;
  let investmentScoreWeight = 0;

  if (budgetScore < 60) {
    prepaymentScore += 2;
  }
  if (debtRatio > 0.33) {
    prepaymentScore += 2;
  }
  if (profile.riskProfile.level === "prudent") {
    prepaymentScore += 2;
  } else if (profile.riskProfile.level === "balanced") {
    prepaymentScore += 1;
  }
  if (inputs.horizonYears < 6) {
    prepaymentScore += 1;
  }
  if (prepaymentOption.projections.monthlyPaymentSaved > 0) {
    prepaymentScore += 1;
  }

  if (inputs.horizonYears >= 8) {
    investmentScoreWeight += 2;
  } else if (inputs.horizonYears >= 6) {
    investmentScoreWeight += 1;
  }
  if (investmentScore >= 60) {
    investmentScoreWeight += 2;
  } else if (investmentScore >= 45) {
    investmentScoreWeight += 1;
  }
  if (profile.riskProfile.level === "dynamic") {
    investmentScoreWeight += 2;
  } else if (profile.riskProfile.level === "balanced") {
    investmentScoreWeight += 1;
  }
  if (investmentOption.projections.projectedGain > prepaymentOption.projections.freedCashOverHorizon) {
    investmentScoreWeight += 1;
  }
  if (baseEmergencyMonths >= targetEmergency) {
    investmentScoreWeight += 1;
  }

  const recommendedOption =
    investmentScoreWeight > prepaymentScore
      ? investmentOption
      : prepaymentOption;

  return {
    meaning:
      "Cette simulation oppose deux logiques differentes : gagner du confort budgetaire tout de suite, ou viser davantage de capital a terme. Le bon choix depend surtout de votre stabilite actuelle, de votre horizon et de votre tolerance au risque.",
    recommendedOption: recommendedOption.key === "prepayment"
      ? {
          key: prepaymentOption.key,
          label: prepaymentOption.label,
          why:
            `Je recommande plutot le remboursement anticipe ici car votre situation profite davantage ` +
            `d'une baisse des charges fixes que d'une projection de capital future. ` +
            `Vous liberez ${formatCurrency(prepaymentOption.projections.monthlyPaymentSaved)} par mois, ` +
            `ce qui renforce la marge de manoeuvre du foyer.`,
          bestFor: compactList([
            budgetScore < 60 ? "foyer dont le budget reste encore sensible" : null,
            debtRatio > 0.33 ? "profil qui veut faire baisser la pression d'endettement" : null,
            profile.riskProfile.level === "prudent"
              ? "profil prudent ou horizon plutot court"
              : "profil qui priorise le confort budgetaire immediat",
          ]),
          lessSuitableFor: [
            "situation deja tres stable avec horizon long et forte capacite a investir",
            "foyer qui ne veut pas immobiliser son capital dans la dette",
          ],
          watchpoints: compactList([
            getMetricAfter(prepaymentOption, "emergency_fund_months") < targetEmergency
              ? `verifier que la reserve restante reste acceptable apres l'operation`
              : null,
            "demander les conditions reelles de remboursement anticipe a la banque",
          ]),
          nextSteps: [
            "verifier le capital reellement mobilisable sans fragiliser la tresorerie",
            "controler les frais ou penalites eventuels du credit",
            "rejouer la simulation avec plusieurs montants pour trouver un bon equilibre",
          ],
        }
      : {
          key: investmentOption.key,
          label: investmentOption.label,
          why:
            `Je recommande plutot l'investissement ici car le bilan de reference est assez stable ` +
            `pour supporter une logique de long terme. Sous les hypotheses retenues, ` +
            `l'option projette ${formatCurrency(investmentOption.projections.projectedFutureValue)} ` +
            `a horizon ${inputs.horizonYears} ans, avec un gain projete de ${formatCurrency(investmentOption.projections.projectedGain)}.`,
          bestFor: compactList([
            inputs.horizonYears >= 8 ? "profil avec horizon long" : null,
            investmentScore >= 60 ? "foyer deja assez pret pour investir regulierement" : null,
            profile.riskProfile.level !== "prudent"
              ? "profil balance ou dynamique"
              : "profil dont le budget est deja stabilise",
          ]),
          lessSuitableFor: [
            "foyer qui a d'abord besoin d'alleger ses mensualites",
            "profil qui supporte mal l'incertitude sur le rendement final",
          ],
          watchpoints: compactList([
            baseEmergencyMonths < targetEmergency
              ? `la reserve de securite doit rester suffisante apres mobilisation du capital`
              : null,
            "tester aussi une hypothese de rendement plus prudente avant de decider",
          ]),
          nextSteps: [
            "valider un horizon realiste et un niveau de risque coherent avec votre profil",
            "comparer le rendement brut simule a un rendement net plus prudent",
            "rejouer le scenario apres securisation de la tresorerie si besoin",
          ],
        },
  };
}

function buildPeaVsLifeInsuranceDecisionGuide({
  profile,
  baseBilan,
  inputs,
  summary,
  options,
}) {
  const peaOption = findRequiredOption(options, "pea");
  const lifeInsuranceOption = findRequiredOption(options, "life_insurance");
  const investmentScore = getBaseScore(baseBilan, "investment_readiness_score");
  let peaScore = 0;
  let lifeScore = 0;

  if (inputs.horizonYears >= 8) {
    peaScore += 2;
  }
  if (profile.riskProfile.level === "dynamic") {
    peaScore += 2;
  } else if (profile.riskProfile.level === "balanced") {
    peaScore += 1;
  }
  if (peaOption.projections.projectedFutureValue >= lifeInsuranceOption.projections.projectedFutureValue) {
    peaScore += 1;
  }
  if (investmentScore >= 60) {
    peaScore += 1;
  }

  if (profile.riskProfile.level === "prudent") {
    lifeScore += 2;
  }
  if (inputs.horizonYears < 8) {
    lifeScore += 1;
  }
  if (lifeInsuranceOption.projections.projectedFutureValue > peaOption.projections.projectedFutureValue) {
    lifeScore += 1;
  }

  const recommendedOption = peaScore >= lifeScore ? peaOption : lifeInsuranceOption;

  return {
    meaning:
      "Cette simulation aide a choisir une direction d'epargne entre deux enveloppes, mais elle ne remplace pas encore une recommandation produit complete. Elle compare surtout l'effort d'epargne, l'horizon et les hypotheses de rendement.",
    recommendedOption: recommendedOption.key === "pea"
      ? {
          key: peaOption.key,
          label: peaOption.label,
          why:
            `Je recommande plutot le PEA ici car votre profil et votre horizon rendent ` +
            `coherente une recherche de capital plus ambitieuse. Sous les hypotheses retenues, ` +
            `le PEA projette ${formatCurrency(peaOption.projections.projectedFutureValue)} a horizon ${inputs.horizonYears} ans.`,
          bestFor: compactList([
            inputs.horizonYears >= 8 ? "profil avec horizon long" : null,
            profile.riskProfile.level !== "prudent"
              ? "profil balance ou dynamique"
              : null,
            "objectif principal de croissance du capital",
          ]),
          lessSuitableFor: [
            "profil qui veut avant tout une trajectoire plus prudente",
            "utilisateur qui ne supporte pas une projection plus dependante du rendement retenu",
          ],
          watchpoints: [
            "la recommandation ne tient pas compte ici de la fiscalite reelle des enveloppes",
            "verifier que l'effort mensuel reste soutenable dans le budget",
          ],
          nextSteps: [
            "confirmer que l'horizon d'investissement est vraiment long",
            "tester une hypothese de rendement plus basse pour verifier la robustesse du choix",
            "comparer ensuite fiscalite et frais reellement applicables",
          ],
        }
      : {
          key: lifeInsuranceOption.key,
          label: lifeInsuranceOption.label,
          why:
            `Je recommande plutot l'assurance-vie ici parce qu'elle reste plus coherente ` +
            `avec un profil ou un horizon plus prudent dans le cadre simplifie du MVP. ` +
            `L'objectif principal devient la regularite de l'effort d'epargne plutot que la recherche du rendement maximal.`,
          bestFor: compactList([
            profile.riskProfile.level === "prudent" ? "profil prudent" : null,
            inputs.horizonYears < 8 ? "horizon moins long ou moins certain" : null,
            "utilisateur qui prefere une hypothese de progression plus moderee",
          ]),
          lessSuitableFor: [
            "profil qui cherche d'abord la valeur future maximale a long terme",
            "utilisateur pret a accepter davantage de volatilite potentielle",
          ],
          watchpoints: [
            "les specificites reelles de contrat, les frais et la fiscalite ne sont pas modelises ici",
            "une enveloppe plus prudente n'est pas automatiquement meilleure si l'objectif est tres long terme",
          ],
          nextSteps: [
            "valider que l'effort mensuel reste soutenable sur la duree",
            "comparer fiscalite, frais et flexibilite reelle des enveloppes avant arbitrage final",
            "rejouer la simulation avec plusieurs hypotheses de rendement",
          ],
        },
  };
}

function buildPedagogy({ scenarioKey, assumptions }) {
  const config = getPedagogyConfig(scenarioKey);

  return {
    whatThisSimulationMeasures: config.whatThisSimulationMeasures,
    howToRead: config.howToRead,
    assumptionsExplained: assumptions.map((assumption, index) => ({
      title: config.assumptionTitles[index] ?? `Hypothese ${index + 1}`,
      explanation: assumption,
    })),
    calculationLimits: config.calculationLimits,
  };
}

function getPedagogyConfig(scenarioKey) {
  switch (scenarioKey) {
    case "expense_reduction":
      return {
        whatThisSimulationMeasures:
          "L'effet d'une baisse durable de charges sur votre equilibre mensuel et vos priorites patrimoniales.",
        howToRead:
          "Regardez d'abord la capacite d'epargne et le reste a vivre, puis verifiez si certaines alertes de recommandations disparaissent.",
        assumptionTitles: ["Effet immediat", "Profil inchange"],
        calculationLimits: [
          "La simulation ne verifie pas si la baisse de charge est realiste dans la vie courante.",
          "Les couts ponctuels lies a un changement de contrat ou d'habitude ne sont pas integres.",
        ],
      };
    case "prepayment_vs_investment":
      return {
        whatThisSimulationMeasures:
          "Un arbitrage entre soulagement budgetaire immediat et recherche de capital futur a partir du meme capital disponible.",
        howToRead:
          "Comparez le gain mensuel et la baisse d'endettement pour le remboursement, puis la valeur future et le gain projete pour l'investissement.",
        assumptionTitles: [
          "Mensualite de dette",
          "Capitalisation de l'investissement",
          "Perimetre simplifie",
        ],
        calculationLimits: [
          "Aucune penalite, aucun frais bancaire ni aucune renego de credit ne sont integres.",
          "Le rendement d'investissement est purement hypothese et ne constitue pas une prevision.",
          "La fiscalite nette comparee entre dette et investissement n'est pas modelee.",
        ],
      };
    case "pea_vs_life_insurance":
      return {
        whatThisSimulationMeasures:
          "Une comparaison de direction d'epargne entre deux enveloppes a effort identique, sous hypotheses de rendement simplifiees.",
        howToRead:
          "Verifiez d'abord que l'effort mensuel reste soutenable, puis comparez la valeur future projetee et le gain projete de chaque option.",
        assumptionTitles: [
          "Effort d'epargne identique",
          "Impact budgetaire",
          "Rendements simplifies",
        ],
        calculationLimits: [
          "La fiscalite propre a chaque enveloppe n'est pas integree.",
          "Les frais, la disponibilite, la transmission et les details contractuels ne sont pas modelises.",
          "Le resultat compare une logique economique simplifiee, pas encore un produit reel.",
        ],
      };
    default:
      throw new Error(`Unsupported pedagogy scenario '${scenarioKey}'.`);
  }
}

function getMetricDelta(option, metricKey) {
  return option.comparison.metricMap[metricKey]?.delta ?? 0;
}

function getMetricAfter(option, metricKey) {
  return option.comparison.metricMap[metricKey]?.after ?? 0;
}

function getBaseMetric(baseBilan, metricKey) {
  return baseBilan.metrics.find((metric) => metric.key === metricKey)?.value ?? 0;
}

function getBaseScore(baseBilan, scoreKey) {
  return baseBilan.scores.find((score) => score.key === scoreKey)?.value ?? 0;
}

function findRequiredOption(options, optionKey) {
  const option = options.find((candidate) => candidate.key === optionKey);

  if (!option) {
    throw new Error(`Missing option '${optionKey}' in decision guide.`);
  }

  return option;
}

function compactList(values) {
  return values.filter(Boolean);
}

function formatTitleList(values) {
  return values.join(", ");
}

function formatCurrency(value) {
  return `${Math.round(value).toLocaleString("fr-FR")} EUR`;
}

function formatPercent(value) {
  return `${roundTo(value * 100, 1).toLocaleString("fr-FR")} %`;
}

function roundTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
