const REQUIRED_METHODS = [
  "migrate",
  "getMigrationState",
  "assertReady",
  "getHealthDetails",
  "close",
];

export function assertPersistenceAdapter(adapter) {
  if (!adapter || typeof adapter !== "object") {
    throw new Error("Persistence adapter must be an object.");
  }

  if (typeof adapter.driver !== "string" || adapter.driver.length === 0) {
    throw new Error("Persistence adapter must expose a driver string.");
  }

  if (
    typeof adapter.targetDescription !== "string" ||
    adapter.targetDescription.length === 0
  ) {
    throw new Error("Persistence adapter must expose a targetDescription string.");
  }

  if (!adapter.repositories || typeof adapter.repositories !== "object") {
    throw new Error("Persistence adapter must expose repositories.");
  }

  if (
    !adapter.repositories.household ||
    !adapter.repositories.bilan ||
    !adapter.repositories.simulation
  ) {
    throw new Error(
      "Persistence adapter must expose household, bilan and simulation repositories.",
    );
  }

  for (const methodName of REQUIRED_METHODS) {
    if (typeof adapter[methodName] !== "function") {
      throw new Error(`Persistence adapter is missing required method '${methodName}'.`);
    }
  }

  return adapter;
}
