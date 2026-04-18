CREATE TABLE calculation_runs (
    id TEXT PRIMARY KEY,
    household_id TEXT NOT NULL,
    profile_version_id TEXT NOT NULL,
    trigger_type TEXT NOT NULL,
    engine_version TEXT NOT NULL,
    input_fingerprint TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    completed_at TEXT NOT NULL,
    FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE,
    FOREIGN KEY (profile_version_id) REFERENCES profile_versions(id) ON DELETE CASCADE
);

CREATE INDEX calculation_runs_household_idx
    ON calculation_runs (household_id, created_at DESC);

CREATE TABLE metric_results (
    id TEXT PRIMARY KEY,
    calculation_run_id TEXT NOT NULL,
    metric_key TEXT NOT NULL,
    label TEXT NOT NULL,
    category TEXT NOT NULL,
    unit TEXT NOT NULL,
    value_numeric REAL,
    value_json TEXT,
    formula_ref TEXT NOT NULL,
    explanation TEXT NOT NULL,
    inputs_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (calculation_run_id) REFERENCES calculation_runs(id) ON DELETE CASCADE
);

CREATE INDEX metric_results_run_idx
    ON metric_results (calculation_run_id, metric_key);

CREATE TABLE bilan_snapshots (
    id TEXT PRIMARY KEY,
    household_id TEXT NOT NULL,
    profile_version_id TEXT NOT NULL,
    calculation_run_id TEXT NOT NULL,
    previous_bilan_snapshot_id TEXT,
    label TEXT NOT NULL,
    engine_version TEXT NOT NULL,
    input_fingerprint TEXT NOT NULL,
    summary_json TEXT NOT NULL,
    analysis_json TEXT NOT NULL,
    restitution_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE,
    FOREIGN KEY (profile_version_id) REFERENCES profile_versions(id) ON DELETE CASCADE,
    FOREIGN KEY (calculation_run_id) REFERENCES calculation_runs(id) ON DELETE CASCADE,
    FOREIGN KEY (previous_bilan_snapshot_id) REFERENCES bilan_snapshots(id) ON DELETE SET NULL
);

CREATE INDEX bilan_snapshots_household_idx
    ON bilan_snapshots (household_id, created_at DESC);
