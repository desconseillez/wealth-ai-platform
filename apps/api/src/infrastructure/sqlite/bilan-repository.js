import { withTransaction } from "#api/infrastructure/sqlite/database.js";

export class SqliteBilanRepository {
  constructor(database) {
    this.database = database;
  }

  saveBilanComputation({ calculationRun, metrics, scores, snapshot, recommendations }) {
    withTransaction(this.database, () => {
      this.database
        .prepare(
          `
            INSERT INTO calculation_runs (
              id,
              household_id,
              profile_version_id,
              trigger_type,
              engine_version,
              input_fingerprint,
              status,
              created_at,
              completed_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
        )
        .run(
          calculationRun.id,
          calculationRun.householdId,
          calculationRun.profileVersionId,
          calculationRun.triggerType,
          calculationRun.engineVersion,
          calculationRun.inputFingerprint,
          calculationRun.status,
          calculationRun.createdAt,
          calculationRun.completedAt,
        );

      const insertMetricStatement = this.database.prepare(
        `
          INSERT INTO metric_results (
            id,
            calculation_run_id,
            metric_key,
            label,
            category,
            unit,
            value_numeric,
            value_json,
            formula_ref,
            explanation,
            inputs_json,
            created_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
      );

      for (const metric of metrics) {
        const serializedValue = serializeMetricValue(metric.value);

        insertMetricStatement.run(
          metric.id,
          metric.calculationRunId,
          metric.key,
          metric.label,
          metric.category,
          metric.unit,
          serializedValue.valueNumeric,
          serializedValue.valueJson,
          metric.formulaRef,
          metric.explanation,
          JSON.stringify(metric.inputs),
          metric.createdAt,
        );
      }

      const insertScoreStatement = this.database.prepare(
        `
          INSERT INTO score_results (
            id,
            calculation_run_id,
            score_key,
            model_version,
            label,
            description,
            value_numeric,
            band,
            scale_min,
            scale_max,
            summary_text,
            factors_json,
            created_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
      );

      for (const score of scores) {
        insertScoreStatement.run(
          score.id,
          score.calculationRunId,
          score.key,
          score.version,
          score.label,
          score.description,
          score.value,
          score.band,
          score.scale.min,
          score.scale.max,
          score.summary,
          JSON.stringify(score.factors),
          score.createdAt,
        );
      }

      this.database
        .prepare(
          `
            INSERT INTO bilan_snapshots (
              id,
              household_id,
              profile_version_id,
              calculation_run_id,
              previous_bilan_snapshot_id,
              label,
              engine_version,
              input_fingerprint,
              summary_json,
              analysis_json,
              restitution_json,
              created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
        )
        .run(
          snapshot.id,
          snapshot.householdId,
          snapshot.profileVersionId,
          snapshot.calculationRunId,
          snapshot.previousBilanSnapshotId,
          snapshot.label,
          snapshot.engineVersion,
          snapshot.inputFingerprint,
          JSON.stringify(snapshot.summary),
          JSON.stringify(snapshot.analysis),
          JSON.stringify(snapshot.restitution),
          snapshot.createdAt,
        );

      const insertRecommendationStatement = this.database.prepare(
        `
          INSERT INTO recommendation_results (
            id,
            bilan_snapshot_id,
            calculation_run_id,
            recommendation_key,
            rule_version,
            title,
            category,
            priority,
            status,
            rationale,
            evidence_json,
            actions_json,
            triggered_by_json,
            created_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
      );

      for (const recommendation of recommendations) {
        insertRecommendationStatement.run(
          recommendation.id,
          recommendation.bilanSnapshotId,
          recommendation.calculationRunId,
          recommendation.key,
          recommendation.version,
          recommendation.title,
          recommendation.category,
          recommendation.priority,
          recommendation.status,
          recommendation.rationale,
          JSON.stringify(recommendation.evidence),
          JSON.stringify(recommendation.actions),
          JSON.stringify(recommendation.triggeredBy),
          recommendation.createdAt,
        );
      }
    });

    return this.getBilanSnapshotById(snapshot.id);
  }

  getLatestBilanSnapshot(householdId) {
    const row = this.database
      .prepare(
        `
          SELECT *
          FROM bilan_snapshots
          WHERE household_id = ?
          ORDER BY created_at DESC
          LIMIT 1
        `,
      )
      .get(householdId);

    if (!row) {
      return null;
    }

    return this.mapSnapshotRowToFullSnapshot(row);
  }

  listBilanSnapshotPreviews(householdId) {
    const rows = this.database
      .prepare(
        `
          SELECT *
          FROM bilan_snapshots
          WHERE household_id = ?
          ORDER BY created_at DESC
        `,
      )
      .all(householdId);

    return rows.map((row) => mapSnapshotPreview(row));
  }

  findLatestBilanSnapshotPreview(householdId) {
    const row = this.database
      .prepare(
        `
          SELECT *
          FROM bilan_snapshots
          WHERE household_id = ?
          ORDER BY created_at DESC
          LIMIT 1
        `,
      )
      .get(householdId);

    return row ? mapSnapshotPreview(row) : null;
  }

  getBilanSnapshotPreviewById(snapshotId) {
    const row = this.database
      .prepare(
        `
          SELECT *
          FROM bilan_snapshots
          WHERE id = ?
        `,
      )
      .get(snapshotId);

    return row ? mapSnapshotPreview(row) : null;
  }

  getBilanSnapshotById(snapshotId) {
    const row = this.database
      .prepare(
        `
          SELECT *
          FROM bilan_snapshots
          WHERE id = ?
        `,
      )
      .get(snapshotId);

    if (!row) {
      return null;
    }

    return this.mapSnapshotRowToFullSnapshot(row);
  }

  mapSnapshotRowToFullSnapshot(row) {
    const preview = mapSnapshotPreview(row);
    const metrics = this.database
      .prepare(
        `
          SELECT *
          FROM metric_results
          WHERE calculation_run_id = ?
          ORDER BY created_at ASC, metric_key ASC
        `,
      )
      .all(row.calculation_run_id)
      .map((metricRow) => mapMetricRow(metricRow));
    const scores = this.database
      .prepare(
        `
          SELECT *
          FROM score_results
          WHERE calculation_run_id = ?
          ORDER BY value_numeric DESC, score_key ASC
        `,
      )
      .all(row.calculation_run_id)
      .map((scoreRow) => mapScoreRow(scoreRow));
    const recommendations = this.database
      .prepare(
        `
          SELECT *
          FROM recommendation_results
          WHERE bilan_snapshot_id = ?
          ORDER BY
            CASE priority
              WHEN 'high' THEN 0
              WHEN 'medium' THEN 1
              ELSE 2
            END ASC,
            recommendation_key ASC
        `,
      )
      .all(row.id)
      .map((recommendationRow) => mapRecommendationRow(recommendationRow));

    return {
      ...preview,
      calculationRunId: row.calculation_run_id,
      metrics,
      scores,
      analysis: JSON.parse(row.analysis_json),
      recommendations,
      restitution: JSON.parse(row.restitution_json),
    };
  }
}

function mapSnapshotPreview(row) {
  return {
    id: row.id,
    householdId: row.household_id,
    profileVersionId: row.profile_version_id,
    previousBilanSnapshotId: row.previous_bilan_snapshot_id,
    label: row.label,
    engineVersion: row.engine_version,
    inputFingerprint: row.input_fingerprint,
    summary: JSON.parse(row.summary_json),
    createdAt: row.created_at,
  };
}

function mapMetricRow(row) {
  return {
    id: row.id,
    calculationRunId: row.calculation_run_id,
    key: row.metric_key,
    label: row.label,
    category: row.category,
    unit: row.unit,
    value: deserializeMetricValue(row),
    formulaRef: row.formula_ref,
    explanation: row.explanation,
    inputs: JSON.parse(row.inputs_json),
    createdAt: row.created_at,
  };
}

function mapScoreRow(row) {
  return {
    id: row.id,
    calculationRunId: row.calculation_run_id,
    key: row.score_key,
    version: row.model_version,
    label: row.label,
    description: row.description,
    value: row.value_numeric,
    band: row.band,
    scale: {
      min: row.scale_min,
      max: row.scale_max,
    },
    summary: row.summary_text,
    factors: JSON.parse(row.factors_json),
    createdAt: row.created_at,
  };
}

function mapRecommendationRow(row) {
  return {
    id: row.id,
    bilanSnapshotId: row.bilan_snapshot_id,
    calculationRunId: row.calculation_run_id,
    key: row.recommendation_key,
    version: row.rule_version,
    title: row.title,
    category: row.category,
    priority: row.priority,
    status: row.status,
    rationale: row.rationale,
    evidence: JSON.parse(row.evidence_json),
    actions: JSON.parse(row.actions_json),
    triggeredBy: JSON.parse(row.triggered_by_json),
    createdAt: row.created_at,
  };
}

function serializeMetricValue(value) {
  if (typeof value === "number") {
    return {
      valueNumeric: value,
      valueJson: null,
    };
  }

  return {
    valueNumeric: null,
    valueJson: JSON.stringify(value),
  };
}

function deserializeMetricValue(row) {
  if (row.value_json !== null) {
    return JSON.parse(row.value_json);
  }

  return row.value_numeric;
}
