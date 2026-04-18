export function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function deepMerge(baseValue, overrideValue) {
  if (Array.isArray(overrideValue)) {
    return overrideValue.map((item) => structuredClone(item));
  }

  if (isPlainObject(baseValue) && isPlainObject(overrideValue)) {
    const result = {};
    const keys = new Set([...Object.keys(baseValue), ...Object.keys(overrideValue)]);

    for (const key of keys) {
      if (!(key in overrideValue)) {
        result[key] = structuredClone(baseValue[key]);
        continue;
      }

      const baseChild = baseValue[key];
      const overrideChild = overrideValue[key];

      if (isPlainObject(baseChild) && isPlainObject(overrideChild)) {
        result[key] = deepMerge(baseChild, overrideChild);
        continue;
      }

      if (Array.isArray(overrideChild)) {
        result[key] = overrideChild.map((item) => structuredClone(item));
        continue;
      }

      result[key] = structuredClone(overrideChild);
    }

    return result;
  }

  return structuredClone(overrideValue);
}
