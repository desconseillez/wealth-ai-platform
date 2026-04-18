import { calculateBaseBilan } from "#calc/index.js";
import { buildGlobalOverview } from "#overview/index.js";
import { evaluateRecommendations } from "#rules/index.js";
import { calculateScores } from "#scores/index.js";
import { buildBilanDecisionGuide } from "./bilan-decision-guide.js";

export function buildBilanEvaluation(profileData) {
  const calculation = calculateBaseBilan(profileData);
  const scores = calculateScores({
    profile: profileData,
    metrics: calculation.metrics,
  });
  const recommendations = evaluateRecommendations({
    profile: profileData,
    metrics: calculation.metrics,
    scores,
  });
  const decisionGuide = buildBilanDecisionGuide({
    profile: profileData,
    summary: calculation.summary,
    metrics: calculation.metrics,
    analysis: calculation.analysis,
    scores,
    recommendations,
  });
  const globalOverview = buildGlobalOverview({
    profile: profileData,
    summary: calculation.summary,
    metrics: calculation.metrics,
    analysis: calculation.analysis,
    scores,
    recommendations,
  });

  return {
    engineVersion: calculation.engineVersion,
    summary: calculation.summary,
    metrics: calculation.metrics,
    analysis: calculation.analysis,
    scores,
    recommendations,
    restitution: buildExtendedRestitution({
      baseRestitution: calculation.restitution,
      scores,
      recommendations,
      decisionGuide,
      globalOverview,
    }),
  };
}

export function buildExtendedRestitution({
  baseRestitution,
  scores,
  recommendations,
  decisionGuide,
  globalOverview,
}) {
  return {
    ...baseRestitution,
    scoreCards: scores.map((score) => ({
      key: score.key,
      title: score.label,
      value: score.value,
      valueLabel: `${score.value}/100`,
      band: score.band,
      explanation: score.summary,
    })),
    priorityActions: recommendations.slice(0, 3).map((recommendation) => ({
      key: recommendation.key,
      title: recommendation.title,
      priority: recommendation.priority,
      rationale: recommendation.rationale,
    })),
    decisionGuide,
    globalOverview,
  };
}
