const currencyFormatter = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
const currencyWithDecimalsFormatter = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 2,
});
const percentFormatter = new Intl.NumberFormat("fr-FR", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const integerFormatter = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 0,
});
const decimalFormatter = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 1,
});

export const scenarioFormCatalog = {
  expense_reduction: {
    label: "Reduction de charges",
    description:
      "Teste l'effet d'une baisse mensuelle de charges sur la marge budgetaire, les scores et les recommandations.",
    visibleAssumptions: [
      "La reduction s'applique immediatement sur le poste choisi.",
      "Le reste du profil et du bilan reste stable pour la comparaison.",
    ],
    fields: [
      {
        name: "expenseField",
        label: "Poste de charge cible",
        kind: "select",
        required: true,
        options: [
          { value: "housingMonthly", label: "Logement" },
          { value: "livingMonthly", label: "Vie courante" },
          { value: "insuranceMonthly", label: "Assurances" },
          { value: "transportMonthly", label: "Transport" },
          { value: "educationMonthly", label: "Education" },
          { value: "taxesMonthly", label: "Impots et taxes" },
          { value: "leisureMonthly", label: "Loisirs" },
          { value: "subscriptionsMonthly", label: "Abonnements" },
          { value: "otherMonthly", label: "Autres charges" },
        ],
        defaultValue: "otherMonthly",
      },
      {
        name: "monthlyReduction",
        label: "Reduction mensuelle visee",
        kind: "number",
        min: "1",
        step: "10",
        placeholder: "80",
        required: true,
        help: "Montant en euros par mois.",
        valueType: "number",
      },
    ],
  },
  prepayment_vs_investment: {
    label: "Remboursement anticipe vs investissement",
    description:
      "Compare l'usage d'un capital disponible entre remboursement partiel d'une dette et investissement du meme montant.",
    visibleAssumptions: [
      "Le remboursement anticipe reduit proportionnellement la mensualite de la dette ciblee.",
      "La projection d'investissement reste pedagogique et n'integre ni fiscalite ni frais reels.",
    ],
    fields: [
      {
        name: "availableCapital",
        label: "Capital disponible",
        kind: "number",
        min: "1",
        step: "100",
        placeholder: "10000",
        required: true,
        help: "Montant mobilisable aujourd'hui.",
        valueType: "number",
      },
      {
        name: "horizonYears",
        label: "Horizon de comparaison",
        kind: "number",
        min: "1",
        step: "1",
        placeholder: "5",
        defaultValue: "5",
        required: true,
        help: "Nombre d'annees pour la projection.",
        valueType: "number",
      },
      {
        name: "targetDebt",
        label: "Dette cible",
        kind: "select",
        options: [
          { value: "", label: "Selection automatique" },
          { value: "mortgage", label: "Credit immobilier" },
          { value: "consumer", label: "Credit conso" },
          { value: "other", label: "Autre dette" },
        ],
        defaultValue: "",
      },
      {
        name: "expectedAnnualReturn",
        label: "Rendement annuel attendu",
        kind: "number",
        min: "0",
        step: "0.1",
        placeholder: "5",
        help: "En pourcentage. Laissez vide pour utiliser l'hypothese par profil.",
        valueType: "percent",
      },
    ],
  },
  pea_vs_life_insurance: {
    label: "PEA vs assurance-vie",
    description:
      "Compare deux enveloppes a effort d'investissement identique pour visualiser la valeur future et l'impact budgetaire.",
    visibleAssumptions: [
      "Le versement initial et l'effort mensuel sont strictement identiques dans les deux options.",
      "Les rendements retenus sont des hypotheses simples, sans fiscalite fine ni produits reels.",
    ],
    fields: [
      {
        name: "initialContribution",
        label: "Versement initial",
        kind: "number",
        min: "0",
        step: "100",
        placeholder: "5000",
        help: "Peut etre nul si vous testez uniquement un effort mensuel.",
        valueType: "number",
      },
      {
        name: "monthlyContribution",
        label: "Effort mensuel",
        kind: "number",
        min: "0",
        step: "10",
        placeholder: "200",
        help: "Montant mensuel investi.",
        valueType: "number",
      },
      {
        name: "horizonYears",
        label: "Horizon d'investissement",
        kind: "number",
        min: "1",
        step: "1",
        placeholder: "8",
        defaultValue: "8",
        required: true,
        valueType: "number",
      },
      {
        name: "peaAnnualReturn",
        label: "Rendement annuel PEA",
        kind: "number",
        min: "0",
        step: "0.1",
        placeholder: "5",
        help: "En pourcentage. Optionnel.",
        valueType: "percent",
      },
      {
        name: "lifeInsuranceAnnualReturn",
        label: "Rendement annuel assurance-vie",
        kind: "number",
        min: "0",
        step: "0.1",
        placeholder: "4",
        help: "En pourcentage. Optionnel.",
        valueType: "percent",
      },
    ],
  },
};

const projectionLabels = {
  annualReturn: "Rendement annuel retenu",
  expectedAnnualReturn: "Rendement annuel retenu",
  freedCashOverHorizon: "Tresorerie liberee sur l'horizon",
  monthlyPaymentSaved: "Mensualite liberee",
  projectedFutureValue: "Valeur future projetee",
  projectedGain: "Gain projete",
};

export function formatCurrency(value) {
  return currencyFormatter.format(Number(value) || 0);
}

export function formatDateTime(value) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function formatMetricValue(metric) {
  const numericValue = Number(metric.value ?? metric);

  switch (metric.unit) {
    case "currency":
      return formatCurrencyPrecise(numericValue);
    case "currency_month":
      return `${formatCurrencyPrecise(numericValue)} / mois`;
    case "months":
      return `${decimalFormatter.format(numericValue)} mois`;
    case "ratio":
      return percentFormatter.format(numericValue);
    default:
      return integerFormatter.format(numericValue);
  }
}

export function formatMetricDelta(metric) {
  const delta = Number(metric.delta) || 0;
  const prefix = delta > 0 ? "+" : delta < 0 ? "-" : "";
  const absoluteDelta = Math.abs(delta);

  switch (metric.unit) {
    case "currency":
      return `${prefix}${formatCurrencyPrecise(absoluteDelta)}`;
    case "currency_month":
      return `${prefix}${formatCurrencyPrecise(absoluteDelta)} / mois`;
    case "months":
      return `${prefix}${decimalFormatter.format(absoluteDelta)} mois`;
    case "ratio":
      return `${prefix}${decimalFormatter.format(absoluteDelta * 100)} pts`;
    default:
      return `${prefix}${decimalFormatter.format(absoluteDelta)}`;
  }
}

export function formatScoreDelta(score) {
  const delta = Number(score.delta) || 0;
  const prefix = delta > 0 ? "+" : delta < 0 ? "-" : "";
  return `${prefix}${Math.abs(delta)} pts`;
}

export function getDeltaTone(value, reverse = false) {
  if (value === 0) {
    return "neutral";
  }

  const isPositive = reverse ? value < 0 : value > 0;
  return isPositive ? "positive" : "negative";
}

export function getStatusPresentation(globalStatus) {
  switch (globalStatus) {
    case "solide":
      return { label: "Situation solide", tone: "solide" };
    case "a_consolider":
      return { label: "A consolider", tone: "consolider" };
    case "fragile":
      return { label: "Situation fragile", tone: "fragile" };
    default:
      return { label: globalStatus, tone: "consolider" };
  }
}

export function getProjectionEntries(projections = {}) {
  return Object.entries(projections).map(([key, value]) => ({
    key,
    label: projectionLabels[key] ?? humanizeKey(key),
    value: formatProjectionValue(key, value),
  }));
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatProjectionValue(key, value) {
  if (key.toLowerCase().includes("return")) {
    return percentFormatter.format(Number(value) || 0);
  }

  if (
    key.toLowerCase().includes("value") ||
    key.toLowerCase().includes("gain") ||
    key.toLowerCase().includes("saved") ||
    key.toLowerCase().includes("cash")
  ) {
    return formatCurrencyPrecise(Number(value) || 0);
  }

  return integerFormatter.format(Number(value) || 0);
}

function formatCurrencyPrecise(value) {
  return currencyWithDecimalsFormatter.format(Number(value) || 0);
}

function humanizeKey(value) {
  return String(value)
    .replaceAll("_", " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (letter) => letter.toUpperCase());
}
