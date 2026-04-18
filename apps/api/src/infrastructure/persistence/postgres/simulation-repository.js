import { parseJsonColumn } from "#api/infrastructure/persistence/postgres/helpers.js";

export class PostgresSimulationRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async createSimulationRun(simulationRun) {
    await this.pool.query(
      `
        INSERT INTO simulation_runs (
          id,
          household_id,
          profile_version_id,
          base_bilan_snapshot_id,
          scenario_key,
          label,
          engine_version,
          input_fingerprint,
          inputs_json,
          assumptions_json,
          summary_json,
          result_json,
          created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      `,
      [
        simulationRun.id,
        simulationRun.householdId,
        simulationRun.profileVersionId,
        simulationRun.baseBilanSnapshotId,
        simulationRun.scenarioKey,
        simulationRun.label,
        simulationRun.engineVersion,
        simulationRun.inputFingerprint,
        JSON.stringify(simulationRun.inputs),
        JSON.stringify(simulationRun.assumptions),
        JSON.stringify(simulationRun.summary),
        JSON.stringify(simulationRun.result),
        simulationRun.createdAt,
      ],
    );

    return this.getSimulationRunById(simulationRun.householdId, simulationRun.id);
  }

  async listSimulationPreviews(householdId) {
    const result = await this.pool.query(
      `
        SELECT *
        FROM simulation_runs
        WHERE household_id = $1
        ORDER BY created_at DESC
      `,
      [householdId],
    );

    return result.rows.map((row) => mapSimulationPreview(row));
  }

  async listSimulationRuns(householdId) {
    const result = await this.pool.query(
      `
        SELECT *
        FROM simulation_runs
        WHERE household_id = $1
        ORDER BY created_at DESC
      `,
      [householdId],
    );

    return result.rows.map((row) => mapSimulationRun(row));
  }

  async getSimulationRunById(householdId, simulationId) {
    const result = await this.pool.query(
      `
        SELECT *
        FROM simulation_runs
        WHERE household_id = $1 AND id = $2
      `,
      [householdId, simulationId],
    );

    return result.rows[0] ? mapSimulationRun(result.rows[0]) : null;
  }
}

function mapSimulationPreview(row) {
  return {
    id: row.id,
    householdId: row.household_id,
    profileVersionId: row.profile_version_id,
    baseBilanSnapshotId: row.base_bilan_snapshot_id,
    scenarioKey: row.scenario_key,
    label: row.label,
    engineVersion: row.engine_version,
    inputFingerprint: row.input_fingerprint,
    summary: parseJsonColumn(row.summary_json),
    createdAt: row.created_at,
  };
}

function mapSimulationRun(row) {
  return {
    ...mapSimulationPreview(row),
    inputs: parseJsonColumn(row.inputs_json),
    assumptions: parseJsonColumn(row.assumptions_json),
    result: parseJsonColumn(row.result_json),
  };
}
