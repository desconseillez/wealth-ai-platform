export class SqliteSimulationRepository {
  constructor(database) {
    this.database = database;
  }

  createSimulationRun(simulationRun) {
    this.database
      .prepare(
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
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
      )
      .run(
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
      );

    return this.getSimulationRunById(simulationRun.householdId, simulationRun.id);
  }

  listSimulationPreviews(householdId) {
    return this.database
      .prepare(
        `
          SELECT *
          FROM simulation_runs
          WHERE household_id = ?
          ORDER BY created_at DESC
        `,
      )
      .all(householdId)
      .map((row) => mapSimulationPreview(row));
  }

  listSimulationRuns(householdId) {
    return this.database
      .prepare(
        `
          SELECT *
          FROM simulation_runs
          WHERE household_id = ?
          ORDER BY created_at DESC
        `,
      )
      .all(householdId)
      .map((row) => mapSimulationRun(row));
  }

  getSimulationRunById(householdId, simulationId) {
    const row = this.database
      .prepare(
        `
          SELECT *
          FROM simulation_runs
          WHERE household_id = ? AND id = ?
        `,
      )
      .get(householdId, simulationId);

    return row ? mapSimulationRun(row) : null;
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
    summary: JSON.parse(row.summary_json),
    createdAt: row.created_at,
  };
}

function mapSimulationRun(row) {
  return {
    ...mapSimulationPreview(row),
    inputs: JSON.parse(row.inputs_json),
    assumptions: JSON.parse(row.assumptions_json),
    result: JSON.parse(row.result_json),
  };
}
