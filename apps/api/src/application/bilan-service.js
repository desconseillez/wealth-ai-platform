import { randomUUID } from "node:crypto";

import { buildBilanEvaluation } from "#api/application/bilan-runtime.js";
import { AppError } from "#shared/errors.js";

export class BilanService {
  constructor({
    householdRepository,
    bilanRepository,
    clock = () => new Date().toISOString(),
    createId = () => randomUUID(),
  }) {
    this.householdRepository = householdRepository;
    this.bilanRepository = bilanRepository;
    this.clock = clock;
    this.createId = createId;
  }

  async generateBilan(householdId) {
    await this.ensureHouseholdExists(householdId);

    const currentProfile = await this.householdRepository.getCurrentProfileVersion(householdId);

    if (!currentProfile) {
      throw new AppError("A current profile version is required before generating a bilan.", {
        code: "profile_not_found",
        statusCode: 404,
      });
    }

    const previousSnapshot = await this.bilanRepository.findLatestBilanSnapshotPreview(householdId);
    const now = this.clock();
    const evaluation = buildBilanEvaluation(currentProfile.data);
    const calculationRunId = this.createId();
    const snapshotId = this.createId();

    const savedSnapshot = await this.bilanRepository.saveBilanComputation({
      calculationRun: {
        id: calculationRunId,
        householdId,
        profileVersionId: currentProfile.id,
        triggerType: "manual",
        engineVersion: evaluation.engineVersion,
        inputFingerprint: currentProfile.dataHash,
        status: "completed",
        createdAt: now,
        completedAt: now,
      },
      metrics: evaluation.metrics.map((metric) => ({
        ...metric,
        id: this.createId(),
        calculationRunId,
        createdAt: now,
      })),
      scores: evaluation.scores.map((score) => ({
        ...score,
        id: this.createId(),
        calculationRunId,
        createdAt: now,
      })),
      snapshot: {
        id: snapshotId,
        householdId,
        profileVersionId: currentProfile.id,
        calculationRunId,
        previousBilanSnapshotId: previousSnapshot?.id ?? null,
        label: previousSnapshot ? "Bilan v1" : "Premier bilan v1",
        engineVersion: evaluation.engineVersion,
        inputFingerprint: currentProfile.dataHash,
        summary: evaluation.summary,
        analysis: evaluation.analysis,
        restitution: evaluation.restitution,
        createdAt: now,
      },
      recommendations: evaluation.recommendations.map((recommendation) => ({
        ...recommendation,
        id: this.createId(),
        bilanSnapshotId: snapshotId,
        calculationRunId,
        createdAt: now,
      })),
    });

    return serializeBilan(savedSnapshot, previousSnapshot);
  }

  async getLatestBilan(householdId) {
    await this.ensureHouseholdExists(householdId);

    const snapshot = await this.bilanRepository.getLatestBilanSnapshot(householdId);

    if (!snapshot) {
      throw new AppError("No bilan snapshot exists for this household yet.", {
        code: "bilan_not_found",
        statusCode: 404,
      });
    }

    const previousSnapshot = snapshot.previousBilanSnapshotId
      ? await this.bilanRepository.getBilanSnapshotPreviewById(snapshot.previousBilanSnapshotId)
      : null;

    return serializeBilan(snapshot, previousSnapshot);
  }

  async listBilans(householdId) {
    await this.ensureHouseholdExists(householdId);

    const snapshots = await this.bilanRepository.listBilanSnapshotPreviews(householdId);

    return snapshots.map((snapshot) =>
      serializeBilanPreview(snapshot),
    );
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

function serializeBilan(snapshot, previousSnapshot) {
  return {
    id: snapshot.id,
    householdId: snapshot.householdId,
    profileVersionId: snapshot.profileVersionId,
    calculationRunId: snapshot.calculationRunId,
    previousBilanSnapshotId: snapshot.previousBilanSnapshotId,
    createdAt: snapshot.createdAt,
    engineVersion: snapshot.engineVersion,
    label: snapshot.label,
    inputFingerprint: snapshot.inputFingerprint,
    summary: snapshot.summary,
    metrics: snapshot.metrics,
    scores: snapshot.scores,
    analysis: snapshot.analysis,
    recommendations: snapshot.recommendations,
    restitution: snapshot.restitution,
    comparisonToPrevious: buildComparisonToPrevious(snapshot.summary, previousSnapshot?.summary ?? null),
  };
}

function serializeBilanPreview(snapshot) {
  return {
    id: snapshot.id,
    householdId: snapshot.householdId,
    profileVersionId: snapshot.profileVersionId,
    previousBilanSnapshotId: snapshot.previousBilanSnapshotId,
    createdAt: snapshot.createdAt,
    engineVersion: snapshot.engineVersion,
    label: snapshot.label,
    inputFingerprint: snapshot.inputFingerprint,
    summary: snapshot.summary,
  };
}

function buildComparisonToPrevious(currentSummary, previousSummary) {
  if (!previousSummary) {
    return null;
  }

  const currentNumbers = currentSummary.keyNumbers;
  const previousNumbers = previousSummary.keyNumbers;
  const comparison = {};

  for (const key of Object.keys(currentNumbers)) {
    const currentValue = currentNumbers[key];
    const previousValue = previousNumbers[key] ?? null;

    comparison[key] = {
      current: currentValue,
      previous: previousValue,
      delta: typeof previousValue === "number" ? roundTo(currentValue - previousValue, 2) : null,
    };
  }

  return {
    fromSnapshotStatus: previousSummary.globalStatus,
    toSnapshotStatus: currentSummary.globalStatus,
    keyNumbers: comparison,
  };
}

function roundTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
