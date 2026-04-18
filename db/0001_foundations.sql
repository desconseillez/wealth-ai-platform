CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Foyers et utilisateurs
CREATE TABLE households (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reference TEXT NOT NULL UNIQUE,
    label TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id UUID NOT NULL REFERENCES households(id),
    email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL DEFAULT 'individual',
    status TEXT NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Consentements traces par usage et par source
CREATE TABLE consent_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id UUID NOT NULL REFERENCES households(id),
    user_id UUID REFERENCES users(id),
    purpose TEXT NOT NULL,
    source_scope TEXT NOT NULL,
    status TEXT NOT NULL,
    granted_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Donnees declaratives versionnees
CREATE TABLE profile_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id UUID NOT NULL REFERENCES households(id),
    version_no INTEGER NOT NULL,
    source TEXT NOT NULL DEFAULT 'user_declared',
    is_current BOOLEAN NOT NULL DEFAULT FALSE,
    effective_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    change_reason TEXT,
    data_hash TEXT NOT NULL,
    data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (household_id, version_no)
);

CREATE UNIQUE INDEX profile_versions_current_idx
    ON profile_versions (household_id)
    WHERE is_current = TRUE;

-- Donnees externes snapshottees
CREATE TABLE external_data_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id UUID REFERENCES households(id),
    source_system TEXT NOT NULL,
    source_key TEXT NOT NULL,
    dataset_kind TEXT NOT NULL,
    collected_at TIMESTAMPTZ NOT NULL,
    valid_until TIMESTAMPTZ,
    is_user_specific BOOLEAN NOT NULL DEFAULT FALSE,
    raw_payload JSONB NOT NULL,
    normalized_payload JSONB NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX external_data_snapshots_lookup_idx
    ON external_data_snapshots (source_system, source_key, dataset_kind, collected_at DESC);

-- Catalogue des metriques calculables
CREATE TABLE metric_definitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    metric_key TEXT NOT NULL,
    version TEXT NOT NULL,
    label TEXT NOT NULL,
    description TEXT NOT NULL,
    formula_ref TEXT NOT NULL,
    unit TEXT,
    dependencies JSONB NOT NULL DEFAULT '[]'::jsonb,
    explanation_template TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (metric_key, version)
);

-- Execution du moteur de calcul
CREATE TABLE calculation_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id UUID NOT NULL REFERENCES households(id),
    profile_version_id UUID NOT NULL REFERENCES profile_versions(id),
    trigger_type TEXT NOT NULL,
    trigger_ref TEXT,
    calculation_engine_version TEXT NOT NULL,
    ruleset_version TEXT NOT NULL,
    input_fingerprint TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    error_message TEXT,
    logs JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE INDEX calculation_runs_household_idx
    ON calculation_runs (household_id, started_at DESC);

-- Resultats de calcul traces et explicables
CREATE TABLE metric_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    calculation_run_id UUID NOT NULL REFERENCES calculation_runs(id),
    metric_definition_id UUID NOT NULL REFERENCES metric_definitions(id),
    metric_key TEXT NOT NULL,
    value_numeric NUMERIC,
    value_text TEXT,
    value_json JSONB,
    unit TEXT,
    input_lineage JSONB NOT NULL DEFAULT '[]'::jsonb,
    intermediate_values JSONB NOT NULL DEFAULT '{}'::jsonb,
    explanation TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX metric_results_run_idx
    ON metric_results (calculation_run_id, metric_key);

-- Modeles de score transparents
CREATE TABLE score_models (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    score_key TEXT NOT NULL,
    version TEXT NOT NULL,
    label TEXT NOT NULL,
    definition JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (score_key, version)
);

CREATE TABLE score_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    calculation_run_id UUID NOT NULL REFERENCES calculation_runs(id),
    score_model_id UUID NOT NULL REFERENCES score_models(id),
    score_key TEXT NOT NULL,
    score_value NUMERIC NOT NULL,
    score_band TEXT NOT NULL,
    explanation TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE score_component_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    score_result_id UUID NOT NULL REFERENCES score_results(id),
    factor_key TEXT NOT NULL,
    weight NUMERIC NOT NULL,
    raw_value NUMERIC,
    normalized_value NUMERIC,
    contribution NUMERIC NOT NULL,
    explanation TEXT NOT NULL,
    evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Recommandations explicables et versionnees
CREATE TABLE recommendation_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id UUID NOT NULL REFERENCES households(id),
    profile_version_id UUID NOT NULL REFERENCES profile_versions(id),
    calculation_run_id UUID NOT NULL REFERENCES calculation_runs(id),
    ruleset_version TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE TABLE recommendations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recommendation_run_id UUID NOT NULL REFERENCES recommendation_runs(id),
    recommendation_key TEXT NOT NULL,
    priority TEXT NOT NULL,
    category TEXT NOT NULL,
    rule_key TEXT NOT NULL,
    rule_version TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    justification TEXT NOT NULL,
    evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
    assumptions JSONB NOT NULL DEFAULT '[]'::jsonb,
    action_plan JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Snapshots de bilan historises
CREATE TABLE bilan_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id UUID NOT NULL REFERENCES households(id),
    profile_version_id UUID NOT NULL REFERENCES profile_versions(id),
    calculation_run_id UUID NOT NULL REFERENCES calculation_runs(id),
    recommendation_run_id UUID NOT NULL REFERENCES recommendation_runs(id),
    label TEXT NOT NULL,
    summary JSONB NOT NULL,
    diff_from_bilan_id UUID REFERENCES bilan_snapshots(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX bilan_snapshots_household_idx
    ON bilan_snapshots (household_id, created_at DESC);

-- Scenarios et simulations rejouables
CREATE TABLE simulation_scenarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id UUID NOT NULL REFERENCES households(id),
    base_bilan_snapshot_id UUID NOT NULL REFERENCES bilan_snapshots(id),
    scenario_key TEXT NOT NULL,
    label TEXT NOT NULL,
    assumptions JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE simulation_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scenario_id UUID NOT NULL REFERENCES simulation_scenarios(id),
    simulation_engine_version TEXT NOT NULL,
    input_fingerprint TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    outputs JSONB,
    comparison_to_base JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

-- Base documentaire versionnee pour RAG
CREATE TABLE knowledge_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_key TEXT NOT NULL,
    version TEXT NOT NULL,
    title TEXT NOT NULL,
    domain TEXT NOT NULL,
    authority_level TEXT NOT NULL,
    source_uri TEXT NOT NULL,
    checksum TEXT NOT NULL,
    effective_from DATE,
    effective_to DATE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (document_key, version)
);

-- Conversations et audit des reponses
CREATE TABLE assistant_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id UUID NOT NULL REFERENCES households(id),
    user_id UUID REFERENCES users(id),
    title TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE assistant_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES assistant_conversations(id),
    role TEXT NOT NULL,
    content JSONB NOT NULL,
    sources JSONB NOT NULL DEFAULT '[]'::jsonb,
    tool_calls JSONB NOT NULL DEFAULT '[]'::jsonb,
    safety_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Audit d'acces pour les usages sensibles et pro
CREATE TABLE access_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id UUID REFERENCES users(id),
    household_id UUID REFERENCES households(id),
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id UUID,
    channel TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
