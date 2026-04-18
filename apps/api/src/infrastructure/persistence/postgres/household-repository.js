import { withPostgresTransaction } from "#api/infrastructure/persistence/postgres/helpers.js";

export class PostgresHouseholdRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async createHouseholdWithOwner({ householdId, reference, label, ownerId, ownerEmail, now }) {
    await withPostgresTransaction(this.pool, async (client) => {
      await client.query(
        `
          INSERT INTO households (id, reference, label, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5)
        `,
        [householdId, reference, label, now, now],
      );

      await client.query(
        `
          INSERT INTO users (id, household_id, email, role, status, created_at, updated_at)
          VALUES ($1, $2, $3, 'individual', 'active', $4, $5)
        `,
        [ownerId, householdId, ownerEmail, now, now],
      );
    });

    return {
      household: await this.findHouseholdById(householdId),
      owner: await this.findOwnerByHouseholdId(householdId),
      currentProfile: await this.getCurrentProfileVersion(householdId),
    };
  }

  async findHouseholdById(householdId) {
    const result = await this.pool.query(
      `
        SELECT id, reference, label, created_at, updated_at
        FROM households
        WHERE id = $1
      `,
      [householdId],
    );

    return result.rows[0] ? mapHousehold(result.rows[0]) : null;
  }

  async findHouseholdByReference(reference) {
    const result = await this.pool.query(
      `
        SELECT id, reference, label, created_at, updated_at
        FROM households
        WHERE reference = $1
      `,
      [reference],
    );

    return result.rows[0] ? mapHousehold(result.rows[0]) : null;
  }

  async findOwnerByHouseholdId(householdId) {
    const result = await this.pool.query(
      `
        SELECT id, household_id, email, role, status, created_at, updated_at
        FROM users
        WHERE household_id = $1
        ORDER BY created_at ASC
        LIMIT 1
      `,
      [householdId],
    );

    return result.rows[0] ? mapUser(result.rows[0]) : null;
  }

  async findUserByEmail(householdId, email) {
    const result = await this.pool.query(
      `
        SELECT id, household_id, email, role, status, created_at, updated_at
        FROM users
        WHERE household_id = $1 AND email = $2
      `,
      [householdId, email],
    );

    return result.rows[0] ? mapUser(result.rows[0]) : null;
  }

  async ensureUser({ userId, householdId, email, now }) {
    const existingUser = await this.findUserByEmail(householdId, email);

    if (existingUser) {
      return existingUser;
    }

    await this.pool.query(
      `
        INSERT INTO users (id, household_id, email, role, status, created_at, updated_at)
        VALUES ($1, $2, $3, 'individual', 'active', $4, $5)
      `,
      [userId, householdId, email, now, now],
    );

    return this.findUserByEmail(householdId, email);
  }

  async getCurrentProfileVersion(householdId) {
    const result = await this.pool.query(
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
        WHERE household_id = $1 AND is_current = TRUE
        LIMIT 1
      `,
      [householdId],
    );

    return result.rows[0] ? mapProfileVersion(result.rows[0]) : null;
  }

  async listProfileVersions(householdId) {
    const result = await this.pool.query(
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
        WHERE household_id = $1
        ORDER BY version_no DESC
      `,
      [householdId],
    );

    return result.rows.map((row) => mapProfileVersion(row));
  }

  async createProfileVersion(profileVersion) {
    await withPostgresTransaction(this.pool, async (client) => {
      await client.query(
        `
          UPDATE profile_versions
          SET is_current = FALSE
          WHERE household_id = $1 AND is_current = TRUE
        `,
        [profileVersion.householdId],
      );

      await client.query(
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
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        `,
        [
          profileVersion.id,
          profileVersion.householdId,
          profileVersion.versionNo,
          profileVersion.source,
          profileVersion.isCurrent,
          profileVersion.effectiveAt,
          profileVersion.createdByUserId,
          profileVersion.changeReason,
          profileVersion.dataHash,
          JSON.stringify(profileVersion.data),
          profileVersion.createdAt,
        ],
      );
    });

    return this.getCurrentProfileVersion(profileVersion.householdId);
  }

  async getNextProfileVersionNo(householdId) {
    const result = await this.pool.query(
      `
        SELECT COALESCE(MAX(version_no), 0) AS max_version
        FROM profile_versions
        WHERE household_id = $1
      `,
      [householdId],
    );

    return Number(result.rows[0]?.max_version ?? 0) + 1;
  }

  async countHouseholds() {
    const result = await this.pool.query("SELECT COUNT(*) AS count FROM households");
    return Number(result.rows[0]?.count ?? 0);
  }
}

function mapHousehold(row) {
  return {
    id: row.id,
    reference: row.reference,
    label: row.label,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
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
