CREATE TABLE simulation_runs (
    id TEXT PRIMARY KEY,
    household_id TEXT NOT NULL,
    profile_version_id TEXT NOT NULL,
    base_bilan_snapshot_id TEXT NOT NULL,
    scenario_key TEXT NOT NULL,
    label TEXT NOT NULL,
    engine_version TEXT NOT NULL,
    input_fingerprint TEXT NOT NULL,
    inputs_json TEXT NOT NULL,
    assumptions_json TEXT NOT NULL,
    summary_json TEXT NOT NULL,
    result_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE,
    FOREIGN KEY (profile_version_id) REFERENCES profile_versions(id) ON DELETE CASCADE,
    FOREIGN KEY (base_bilan_snapshot_id) REFERENCES bilan_snapshots(id) ON DELETE CASCADE
);

CREATE INDEX simulation_runs_household_idx
    ON simulation_runs (household_id, created_at DESC);
