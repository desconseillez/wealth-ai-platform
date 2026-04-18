CREATE TABLE households (
    id TEXT PRIMARY KEY,
    reference TEXT NOT NULL UNIQUE,
    label TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE users (
    id TEXT PRIMARY KEY,
    household_id TEXT NOT NULL,
    email TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'individual',
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE,
    UNIQUE (household_id, email)
);

CREATE TABLE profile_versions (
    id TEXT PRIMARY KEY,
    household_id TEXT NOT NULL,
    version_no INTEGER NOT NULL,
    source TEXT NOT NULL DEFAULT 'user_declared',
    is_current INTEGER NOT NULL DEFAULT 0,
    effective_at TEXT NOT NULL,
    created_by_user_id TEXT,
    change_reason TEXT,
    data_hash TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE (household_id, version_no)
);

CREATE UNIQUE INDEX profile_versions_current_idx
    ON profile_versions (household_id)
    WHERE is_current = 1;

CREATE INDEX users_household_idx
    ON users (household_id, role, created_at DESC);

CREATE INDEX profile_versions_household_idx
    ON profile_versions (household_id, created_at DESC);
