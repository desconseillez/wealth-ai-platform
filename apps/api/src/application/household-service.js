import { randomBytes, randomUUID } from "node:crypto";

import {
  createHouseholdDraft,
  createProfileVersionDraft,
  normalizeEmail,
  normalizeHouseholdReference,
} from "#domain/index.js";
import { AppError } from "#shared/errors.js";
import { isPlainObject } from "#shared/object.js";

export class HouseholdService {
  constructor({
    repository,
    clock = () => new Date().toISOString(),
    createId = () => randomUUID(),
  }) {
    this.repository = repository;
    this.clock = clock;
    this.createId = createId;
  }

  async createHousehold(payload) {
    const draft = createHouseholdDraft(payload, {
      generateReference: () => this.generateReference(),
    });
    const now = this.clock();
    const householdId = this.createId();
    const ownerId = this.createId();
    const aggregate = await this.repository.createHouseholdWithOwner({
      householdId,
      reference: draft.reference,
      label: draft.label,
      ownerId,
      ownerEmail: draft.ownerEmail,
      now,
    });

    return serializeHouseholdAggregate(aggregate);
  }

  async getHousehold(householdId) {
    const aggregate = await this.getHouseholdAggregateOrThrow(householdId);
    return serializeHouseholdAggregate(aggregate);
  }

  async getCurrentProfile(householdId) {
    const aggregate = await this.getHouseholdAggregateOrThrow(householdId);

    if (!aggregate.currentProfile) {
      throw new AppError("No profile version exists for this household yet.", {
        code: "profile_not_found",
        statusCode: 404,
      });
    }

    return serializeProfileVersion(aggregate.currentProfile);
  }

  async listProfileVersions(householdId) {
    await this.ensureHouseholdExists(householdId);
    const profileVersions = await this.repository.listProfileVersions(householdId);
    return profileVersions.map(serializeProfileVersion);
  }

  async createProfileVersion(householdId, payload) {
    await this.ensureHouseholdExists(householdId);

    if (!isPlainObject(payload)) {
      throw new AppError("Profile version payload must be a JSON object.", {
        code: "invalid_profile_version_payload",
        statusCode: 422,
      });
    }

    const actor = await this.resolveActor(householdId, payload.createdByEmail);
    const currentProfile = await this.repository.getCurrentProfileVersion(householdId);
    const nextVersion = createProfileVersionDraft(
      {
        householdId,
        currentData: currentProfile?.data ?? null,
        patch: payload.patch,
        previousVersionNo: currentProfile?.versionNo ?? 0,
        source: payload.source,
        createdByUserId: actor.id,
        changeReason: payload.changeReason,
        effectiveAt: this.clock(),
      },
      {
        createId: this.createId,
      },
    );

    const savedProfileVersion = await this.repository.createProfileVersion(nextVersion);
    return serializeProfileVersion(savedProfileVersion);
  }

  async getHouseholdByReference(reference) {
    const normalizedReference = normalizeHouseholdReference(reference);

    if (!normalizedReference) {
      return null;
    }

    const household = await this.repository.findHouseholdByReference(normalizedReference);

    if (!household) {
      return null;
    }

    const owner = await this.repository.findOwnerByHouseholdId(household.id);
    const currentProfile = await this.repository.getCurrentProfileVersion(household.id);

    return serializeHouseholdAggregate({
      household,
      owner,
      currentProfile,
    });
  }

  async resolveActor(householdId, createdByEmail) {
    const now = this.clock();

    if (!createdByEmail) {
      const owner = await this.repository.findOwnerByHouseholdId(householdId);

      if (!owner) {
        throw new AppError("No owner found for this household.", {
          code: "owner_not_found",
          statusCode: 500,
        });
      }

      return owner;
    }

    return this.repository.ensureUser({
      userId: this.createId(),
      householdId,
      email: normalizeEmail(createdByEmail, "createdByEmail"),
      now,
    });
  }

  async ensureHouseholdExists(householdId) {
    const household = await this.repository.findHouseholdById(householdId);

    if (!household) {
      throw new AppError("Household not found.", {
        code: "household_not_found",
        statusCode: 404,
      });
    }

    return household;
  }

  async getHouseholdAggregateOrThrow(householdId) {
    const household = await this.ensureHouseholdExists(householdId);
    const owner = await this.repository.findOwnerByHouseholdId(householdId);
    const currentProfile = await this.repository.getCurrentProfileVersion(householdId);

    return {
      household,
      owner,
      currentProfile,
    };
  }

  generateReference() {
    return `HH-${randomBytes(4).toString("hex").toUpperCase()}`;
  }
}

function serializeHouseholdAggregate(aggregate) {
  return {
    household: aggregate.household,
    owner: aggregate.owner,
    currentProfileVersion: aggregate.currentProfile?.versionNo ?? null,
    currentProfileUpdatedAt: aggregate.currentProfile?.createdAt ?? null,
  };
}

function serializeProfileVersion(profileVersion) {
  return {
    id: profileVersion.id,
    householdId: profileVersion.householdId,
    versionNo: profileVersion.versionNo,
    source: profileVersion.source,
    isCurrent: profileVersion.isCurrent,
    effectiveAt: profileVersion.effectiveAt,
    changeReason: profileVersion.changeReason,
    dataHash: profileVersion.dataHash,
    data: profileVersion.data,
    createdAt: profileVersion.createdAt,
    createdByUserId: profileVersion.createdByUserId,
  };
}
