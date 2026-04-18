import { createHash } from "node:crypto";

import { isPlainObject } from "#shared/object.js";

export function stableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }

  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort();
    const entries = keys.map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`);
    return `{${entries.join(",")}}`;
  }

  return JSON.stringify(value);
}

export function createJsonHash(value) {
  return createHash("sha256").update(stableStringify(value)).digest("hex");
}
