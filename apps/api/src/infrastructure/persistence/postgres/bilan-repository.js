import {
  deserializeMetricValue,
  parseJsonColumn,
  serializeMetricValue,
  withPostgresTransaction,
} from "#api/infrastructure/persistence/postgres/helpers.js";

export class PostgresBilanRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async saveBilanComputation({ calculationRun, metrics, scores, snapshot, recommendations }) {
    await withPostgresTransaction(this.pool, async (client) => {
      await client.query(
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
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        `,
        [
          calculationRun.id,
          calculationRun.householdId,
          calculationRun.profileVersionId,
          calculationRun.triggerType,
          calculationRun.engineVersion,
          calculationRun.inputFingerprint,
          calculationRun.status,
          calculationRun.createdAt,
          calculationRun.completedAt,
        ],
      );

      for (const metric of metrics) {
        const serializedValue = serializeMetricValue(metric.value);

        await client.query(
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
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          `,
          [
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
          ],
        );
      }

      for (const score of scores) {
        await client.query(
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
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
          `,
          [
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
          ],
        );
      }

      await client.query(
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
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        `,
        [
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
        ],
      );

      for (const recommendation of recommendations) {
        await client.query(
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
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
          `,
          [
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
          ],
        );
      }
    });

    return this.getBilanSnapshotById(snapshot.id);
  }

  async getLatestBilanSnapshot(householdId) {
    const result = await this.pool.query(
      `
        SELECT *
        FROM bilan_snapshots
        WHERE household_id = $1
        ORDER BY created_at DESC
        LIMIT 1
      `,
      [householdId],
    );

    if (!result.rows[0]) {
      return null;
    }

    return this.mapSnapshotRowToFullSnapshot(result.rows[0]);
  }

  async listBilanSnapshotPreviews(householdId) {
    const result = await this.pool.query(
      `
        SELECT *
        FROM bilan_snapshots
        WHERE household_id = $1
        ORDER BY created_at DESC
      `,
      [householdId],
    );

    return result.rows.map((row) => mapSnapshotPreview(row));
  }

  async findLatestBilanSnapshotPreview(householdId) {
    const result = await this.pool.query(
      `
        SELECT *
        FROM bilan_snapshots
        WHERE household_id = $1
        ORDER BY created_at DESC
        LIMIT 1
      `,
      [householdId],
    );

    return result.rows[0] ? mapSnapshotPreview(result.rows[0]) : null;
  }

  async getBilanSnapshotPreviewById(snapshotId) {
    const result = await this.pool.query(
      `
        SELECT *
        FROM bilan_snapshots
        WHERE id = $1
      `,
      [snapshotId],
    );

    return result.rows[0] ? mapSnapshotPreview(result.rows[0]) : null;
  }

  async getBilanSnapshotById(snapshotId) {
    const result = await this.pool.query(
      `
        SELECT *
        FROM bilan_snapshots
        WHERE id = $1
      `,
      [snapshotId],
    );

    if (!result.rows[0]) {
      return null;
    }

    return this.mapSnapshotRowToFullSnapshot(result.rows[0]);
  }

  async mapSnapshotRowToFullSnapshot(row) {
    const preview = mapSnapshotPreview(row);
    const [metricsResult, scoresResult, recommendationsResult] = await Promise.all([
      this.pool.query(
        `
          SELECT *
          FROM metric_results
          WHERE calculation_run_id = $1
          ORDER BY created_at ASC, metric_key ASC
        `,
        [row.calculation_run_id],
      ),
      this.pool.query(
        `
          SELECT *
          FROM score_results
          WHERE calculation_run_id = $1
          ORDER BY value_numeric DESC, score_key ASC
        `,
        [row.calculation_run_id],
      ),
      this.pool.query(
        `
          SELECT *
          FROM recommendation_results
          WHERE bilan_snapshot_id = $1
          ORDER BY
            CASE priority
              WHEN 'high' THEN 0
              WHEN 'medium' THEN 1
              ELSE 2
            END ASC,
            recommendation_key ASC
        `,
        [row.id],
      ),
    ]);

    return {
      ...preview,
      calculationRunId: row.calculation_run_id,
      metrics: metricsResult.rows.map((metricRow) => mapMetricRow(metricRow)),
      scores: scoresResult.rows.map((scoreRow) => mapScoreRow(scoreRow)),
      analysis: parseJsonColumn(row.analysis_json),
      recommendations: recommendationsResult.rows.map((recommendationRow) =>
        mapRecommendationRow(recommendationRow),
      ),
      restitution: parseJsonColumn(row.restitution_json),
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
    summary: parseJsonColumn(row.summary_json),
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
    inputs: parseJsonColumn(row.inputs_json),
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
    factors: parseJsonColumn(row.factors_json),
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
    evidence: parseJsonColumn(row.evidence_json),
    actions: parseJsonColumn(row.actions_json),
    triggeredBy: parseJsonColumn(row.triggered_by_json),
    createdAt: row.created_at,
  };
}
