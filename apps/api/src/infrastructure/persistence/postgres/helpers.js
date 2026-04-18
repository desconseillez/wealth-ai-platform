export async function withPostgresTransaction(pool, callback) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export function parseJsonColumn(value) {
  if (value === null || value === undefined) {
    return null;
  }

  return typeof value === "string" ? JSON.parse(value) : value;
}

export function serializeMetricValue(value) {
  if (typeof value === "number") {
    return {
      valueNumeric: value,
      valueJson: null,
    };
  }

  return {
    valueNumeric: null,
    valueJson: JSON.stringify(value),
  };
}

export function deserializeMetricValue(row) {
  if (row.value_json !== null) {
    return parseJsonColumn(row.value_json);
  }

  return row.value_numeric;
}
