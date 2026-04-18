CREATE TABLE IF NOT EXISTS households (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  label TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (household_id, email)
);

CREATE TABLE IF NOT EXISTS profile_versions (
  id TEXT PRIMARY KEY,
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  version_no INTEGER NOT NULL,
  source TEXT NOT NULL,
  is_current BOOLEAN NOT NULL,
  effective_at TEXT NOT NULL,
  created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  change_reason TEXT,
  data_hash TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (household_id, version_no)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_profile_versions_current
  ON profile_versions (household_id)
  WHERE is_current = TRUE;

CREATE TABLE IF NOT EXISTS calculation_runs (
  id TEXT PRIMARY KEY,
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  profile_version_id TEXT NOT NULL REFERENCES profile_versions(id) ON DELETE CASCADE,
  trigger_type TEXT NOT NULL,
  engine_version TEXT NOT NULL,
  input_fingerprint TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS metric_results (
  id TEXT PRIMARY KEY,
  calculation_run_id TEXT NOT NULL REFERENCES calculation_runs(id) ON DELETE CASCADE,
  metric_key TEXT NOT NULL,
  label TEXT NOT NULL,
  category TEXT NOT NULL,
  unit TEXT NOT NULL,
  value_numeric DOUBLE PRECISION,
  value_json TEXT,
  formula_ref TEXT NOT NULL,
  explanation TEXT NOT NULL,
  inputs_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS score_results (
  id TEXT PRIMARY KEY,
  calculation_run_id TEXT NOT NULL REFERENCES calculation_runs(id) ON DELETE CASCADE,
  score_key TEXT NOT NULL,
  model_version TEXT NOT NULL,
  label TEXT NOT NULL,
  description TEXT NOT NULL,
  value_numeric DOUBLE PRECISION NOT NULL,
  band TEXT NOT NULL,
  scale_min INTEGER NOT NULL,
  scale_max INTEGER NOT NULL,
  summary_text TEXT NOT NULL,
  factors_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bilan_snapshots (
  id TEXT PRIMARY KEY,
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  profile_version_id TEXT NOT NULL REFERENCES profile_versions(id) ON DELETE CASCADE,
  calculation_run_id TEXT NOT NULL REFERENCES calculation_runs(id) ON DELETE CASCADE,
  previous_bilan_snapshot_id TEXT REFERENCES bilan_snapshots(id) ON DELETE SET NULL,
  label TEXT NOT NULL,
  engine_version TEXT NOT NULL,
  input_fingerprint TEXT NOT NULL,
  summary_json TEXT NOT NULL,
  analysis_json TEXT NOT NULL,
  restitution_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recommendation_results (
  id TEXT PRIMARY KEY,
  bilan_snapshot_id TEXT NOT NULL REFERENCES bilan_snapshots(id) ON DELETE CASCADE,
  calculation_run_id TEXT NOT NULL REFERENCES calculation_runs(id) ON DELETE CASCADE,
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
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS simulation_runs (
  id TEXT PRIMARY KEY,
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  profile_version_id TEXT NOT NULL REFERENCES profile_versions(id) ON DELETE CASCADE,
  base_bilan_snapshot_id TEXT NOT NULL REFERENCES bilan_snapshots(id) ON DELETE CASCADE,
  scenario_key TEXT NOT NULL,
  label TEXT NOT NULL,
  engine_version TEXT NOT NULL,
  input_fingerprint TEXT NOT NULL,
  inputs_json TEXT NOT NULL,
  assumptions_json TEXT NOT NULL,
  summary_json TEXT NOT NULL,
  result_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_household_id ON users (household_id);
CREATE INDEX IF NOT EXISTS idx_profile_versions_household_id ON profile_versions (household_id, version_no DESC);
CREATE INDEX IF NOT EXISTS idx_calculation_runs_household_id ON calculation_runs (household_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bilan_snapshots_household_id ON bilan_snapshots (household_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_simulation_runs_household_id ON simulation_runs (household_id, created_at DESC);
