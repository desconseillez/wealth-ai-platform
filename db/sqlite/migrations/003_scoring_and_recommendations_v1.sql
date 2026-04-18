CREATE TABLE score_results (
    id TEXT PRIMARY KEY,
    calculation_run_id TEXT NOT NULL,
    score_key TEXT NOT NULL,
    model_version TEXT NOT NULL,
    label TEXT NOT NULL,
    description TEXT NOT NULL,
    value_numeric REAL NOT NULL,
    band TEXT NOT NULL,
    scale_min REAL NOT NULL,
    scale_max REAL NOT NULL,
    summary_text TEXT NOT NULL,
    factors_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (calculation_run_id) REFERENCES calculation_runs(id) ON DELETE CASCADE
);

CREATE INDEX score_results_run_idx
    ON score_results (calculation_run_id, score_key);

CREATE TABLE recommendation_results (
    id TEXT PRIMARY KEY,
    bilan_snapshot_id TEXT NOT NULL,
    calculation_run_id TEXT NOT NULL,
    recommendation_key TEXT NOT NULL,
    rule_version TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    priority TEXT NOT NULL,
    status TEXT NOT NULL,
    rationale TEXT NOT NULL,
    evidence_json TEXT NOT NULL,
    actions_json TEXT NOT NULL,
    triggered_by_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (bilan_snapshot_id) REFERENCES bilan_snapshots(id) ON DELETE CASCADE,
    FOREIGN KEY (calculation_run_id) REFERENCES calculation_runs(id) ON DELETE CASCADE
);

CREATE INDEX recommendation_results_snapshot_idx
    ON recommendation_results (bilan_snapshot_id, priority, recommendation_key);
