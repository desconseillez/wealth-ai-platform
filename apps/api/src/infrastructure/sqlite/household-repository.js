import { withTransaction } from "#api/infrastructure/sqlite/database.js";

export class SqliteHouseholdRepository {
  constructor(database) {
    this.database = database;
  }

  createHouseholdWithOwner({ householdId, reference, label, ownerId, ownerEmail, now }) {
    withTransaction(this.database, () => {
      this.database
        .prepare(
          `
            INSERT INTO households (id, reference, label, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?)
          `,
        )
        .run(householdId, reference, label, now, now);

      this.database
        .prepare(
          `
            INSERT INTO users (id, household_id, email, role, status, created_at, updated_at)
            VALUES (?, ?, ?, 'individual', 'active', ?, ?)
          `,
        )
        .run(ownerId, householdId, ownerEmail, now, now);
    });

    return {
      household: this.findHouseholdById(householdId),
      owner: this.findOwnerByHouseholdId(householdId),
      currentProfile: this.getCurrentProfileVersion(householdId),
    };
  }

  findHouseholdById(householdId) {
    const row = this.database
      .prepare(
        `
          SELECT id, reference, label, created_at, updated_at
          FROM households
          WHERE id = ?
        `,
      )
      .get(householdId);

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      reference: row.reference,
      label: row.label,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  findHouseholdByReference(reference) {
    const row = this.database
      .prepare(
        `
          SELECT id, reference, label, created_at, updated_at
          FROM households
          WHERE reference = ?
        `,
      )
      .get(reference);

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      reference: row.reference,
      label: row.label,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  findOwnerByHouseholdId(householdId) {
    const row = this.database
      .prepare(
        `
          SELECT id, household_id, email, role, status, created_at, updated_at
          FROM users
          WHERE household_id = ?
          ORDER BY created_at ASC
          LIMIT 1
        `,
      )
      .get(householdId);

    return row ? mapUser(row) : null;
  }

  findUserByEmail(householdId, email) {
    const row = this.database
      .prepare(
        `
          SELECT id, household_id, email, role, status, created_at, updated_at
          FROM users
          WHERE household_id = ? AND email = ?
        `,
      )
      .get(householdId, email);

    return row ? mapUser(row) : null;
  }

  ensureUser({ userId, householdId, email, now }) {
    const existingUser = this.findUserByEmail(householdId, email);

    if (existingUser) {
      return existingUser;
    }

    this.database
      .prepare(
        `
          INSERT INTO users (id, household_id, email, role, status, created_at, updated_at)
          VALUES (?, ?, ?, 'individual', 'active', ?, ?)
        `,
      )
      .run(userId, householdId, email, now, now);

    return this.findUserByEmail(householdId, email);
  }

  getCurrentProfileVersion(householdId) {
    const row = this.database
      .prepare(
        `
          SELECT
            id,
            household_id,
            version_no,
            source,
            is_current,
            effective_at,
            created_by_user_id,
            change_reason,
            data_hash,
            data,
            created_at
          FROM profile_versions
          WHERE household_id = ? AND is_current = 1
          LIMIT 1
        `,
      )
      .get(householdId);

    return row ? mapProfileVersion(row) : null;
  }

  listProfileVersions(householdId) {
    const rows = this.database
      .prepare(
        `
          SELECT
            id,
            household_id,
            version_no,
            source,
            is_current,
            effective_at,
            created_by_user_id,
            change_reason,
            data_hash,
            data,
            created_at
          FROM profile_versions
          WHERE household_id = ?
          ORDER BY version_no DESC
        `,
      )
      .all(householdId);

    return rows.map((row) => mapProfileVersion(row));
  }

  createProfileVersion(profileVersion) {
    withTransaction(this.database, () => {
      this.database
        .prepare("UPDATE profile_versions SET is_current = 0 WHERE household_id = ? AND is_current = 1")
        .run(profileVersion.householdId);

      this.database
        .prepare(
          `
            INSERT INTO profile_versions (
              id,
              household_id,
              version_no,
              source,
              is_current,
              effective_at,
              created_by_user_id,
              change_reason,
              data_hash,
              data,
              created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
        )
        .run(
          profileVersion.id,
          profileVersion.householdId,
          profileVersion.versionNo,
          profileVersion.source,
          profileVersion.isCurrent ? 1 : 0,
          profileVersion.effectiveAt,
          profileVersion.createdByUserId,
          profileVersion.changeReason,
          profileVersion.dataHash,
          JSON.stringify(profileVersion.data),
          profileVersion.createdAt,
        );
    });

    return this.getCurrentProfileVersion(profileVersion.householdId);
  }

  getNextProfileVersionNo(householdId) {
    const row = this.database
      .prepare(
        `
          SELECT COALESCE(MAX(version_no), 0) AS max_version
          FROM profile_versions
          WHERE household_id = ?
        `,
      )
      .get(householdId);

    return Number(row.max_version) + 1;
  }

  countHouseholds() {
    return this.database.prepare("SELECT COUNT(*) AS count FROM households").get().count;
  }
}

function mapUser(row) {
  return {
    id: row.id,
    householdId: row.household_id,
    email: row.email,
    role: row.role,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapProfileVersion(row) {
  return {
    id: row.id,
    householdId: row.household_id,
    versionNo: row.version_no,
    source: row.source,
    isCurrent: Boolean(row.is_current),
    effectiveAt: row.effective_at,
    createdByUserId: row.created_by_user_id,
    changeReason: row.change_reason,
    dataHash: row.data_hash,
    data: JSON.parse(row.data),
    createdAt: row.created_at,
  };
}
