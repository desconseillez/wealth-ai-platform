import { recommendationRules } from "#config/rules/recommendation-rules.js";

const PRIORITY_ORDER = {
  high: 0,
  medium: 1,
  low: 2,
};

export function evaluateRecommendations({ profile, metrics, scores }) {
  const context = {
    profile,
    metricMap: indexByKey(metrics),
    scoreMap: indexByKey(scores),
  };

  return recommendationRules
    .map((rule) => evaluateRule(rule, context))
    .filter((recommendation) => recommendation !== null)
    .sort(sortRecommendations);
}

function evaluateRule(rule, context) {
  const evaluation = evaluateNode(rule.conditions, context);

  if (!evaluation.matched) {
    return null;
  }

  return {
    key: rule.key,
    version: rule.version,
    title: rule.title,
    category: rule.category,
    priority: rule.priority,
    status: "active",
    rationale: buildRationale(rule.rationale, evaluation.triggeredConditions),
    evidence: rule.evidence.map((source) => resolveSource(source, context)),
    actions: rule.actions,
    triggeredBy: evaluation.triggeredConditions,
  };
}

function evaluateNode(node, context) {
  if (node.all) {
    const results = node.all.map((entry) => evaluateNode(entry, context));
    return {
      matched: results.every((entry) => entry.matched),
      triggeredConditions: results.flatMap((entry) => entry.triggeredConditions),
    };
  }

  if (node.any) {
    const results = node.any.map((entry) => evaluateNode(entry, context));
    const matchedResults = results.filter((entry) => entry.matched);

    return {
      matched: matchedResults.length > 0,
      triggeredConditions: matchedResults.flatMap((entry) => entry.triggeredConditions),
    };
  }

  return evaluateCondition(node, context);
}

function evaluateCondition(condition, context) {
  const actual = resolveSource(condition.source, context);
  const expected = resolveExpected(condition.expected, context);
  const matched = compareValues(actual.value, condition.operator, expected.value);

  return {
    matched,
    triggeredConditions: matched
      ? [
          {
            source: {
              type: actual.type,
              key: actual.key,
              label: actual.label,
            },
            operator: condition.operator,
            actualValue: actual.value,
            actualValueLabel: actual.valueLabel,
            expectedValue: expected.value,
            expectedValueLabel: expected.valueLabel,
          },
        ]
      : [],
  };
}

function resolveExpected(expected, context) {
  if (expected && typeof expected === "object" && "type" in expected) {
    return resolveSource(expected, context);
  }

  return {
    value: expected,
    valueLabel: formatPrimitiveValue(expected),
  };
}

function resolveSource(source, context) {
  switch (source.type) {
    case "metric":
      return resolveMetricSource(source, context.metricMap);
    case "score":
      return resolveScoreSource(source, context.scoreMap);
    case "profile":
      return resolveProfileSource(source, context.profile);
    default:
      throw new Error(`Unsupported recommendation source type '${source.type}'.`);
  }
}

function resolveMetricSource(source, metricMap) {
  const metric = metricMap[source.key];

  if (!metric) {
    throw new Error(`Unknown metric '${source.key}' required by the recommendation engine.`);
  }

  return {
    type: "metric",
    key: source.key,
    label: source.label ?? metric.label,
    value: metric.value,
    unit: metric.unit,
    valueLabel: formatValue(metric.value, metric.unit),
  };
}

function resolveScoreSource(source, scoreMap) {
  const score = scoreMap[source.key];

  if (!score) {
    throw new Error(`Unknown score '${source.key}' required by the recommendation engine.`);
  }

  return {
    type: "score",
    key: source.key,
    label: source.label ?? score.label,
    value: score.value,
    unit: "score",
    valueLabel: `${score.value}/100`,
  };
}

function resolveProfileSource(source, profile) {
  const value = getByPath(profile, source.path);
  const unit = source.unit ?? inferProfileUnit(source.path, value);

  return {
    type: "profile",
    key: source.path,
    label: source.label ?? source.path,
    value,
    unit,
    valueLabel: formatValue(value, unit),
  };
}

function buildRationale(baseRationale, triggeredConditions) {
  const details = triggeredConditions
    .map(
      (condition) =>
        `${condition.source.label}: ${condition.actualValueLabel} (${formatOperator(condition.operator)} ${condition.expectedValueLabel})`,
    )
    .join("; ");

  return details.length > 0 ? `${baseRationale} Constats: ${details}.` : baseRationale;
}

function sortRecommendations(left, right) {
  const priorityDelta =
    (PRIORITY_ORDER[left.priority] ?? PRIORITY_ORDER.low) -
    (PRIORITY_ORDER[right.priority] ?? PRIORITY_ORDER.low);

  if (priorityDelta !== 0) {
    return priorityDelta;
  }

  return left.title.localeCompare(right.title, "fr");
}

function compareValues(actualValue, operator, expectedValue) {
  switch (operator) {
    case "gt":
      return actualValue > expectedValue;
    case "gte":
      return actualValue >= expectedValue;
    case "lt":
      return actualValue < expectedValue;
    case "lte":
      return actualValue <= expectedValue;
    case "eq":
      return actualValue === expectedValue;
    case "neq":
      return actualValue !== expectedValue;
    default:
      throw new Error(`Unsupported operator '${operator}'.`);
  }
}

function inferProfileUnit(path, value) {
  if (typeof value === "number") {
    if (path.includes("Months") || path.includes("Years")) {
      return "count";
    }

    if (path.includes("Savings")) {
      return "eur";
    }
  }

  return "text";
}

function formatValue(value, unit) {
  if (unit === "eur") {
    return `${Math.round(value).toLocaleString("fr-FR")} EUR`;
  }

  if (unit === "ratio") {
    return `${Math.round(value * 1000) / 10} %`;
  }

  if (unit === "months") {
    return `${value} mois`;
  }

  if (unit === "score") {
    return `${value}/100`;
  }

  if (unit === "count") {
    return String(value);
  }

  return formatPrimitiveValue(value);
}

function formatPrimitiveValue(value) {
  if (typeof value === "number") {
    return String(value);
  }

  if (Array.isArray(value)) {
    return value.join(", ");
  }

  if (value === null || value === undefined) {
    return "n/a";
  }

  return String(value);
}

function formatOperator(operator) {
  switch (operator) {
    case "gt":
      return ">";
    case "gte":
      return ">=";
    case "lt":
      return "<";
    case "lte":
      return "<=";
    case "eq":
      return "=";
    case "neq":
      return "!=";
    default:
      return operator;
  }
}

function getByPath(value, path) {
  return path.split(".").reduce((current, key) => current?.[key], value);
}

function indexByKey(items) {
  return Object.fromEntries(items.map((item) => [item.key, item]));
}
