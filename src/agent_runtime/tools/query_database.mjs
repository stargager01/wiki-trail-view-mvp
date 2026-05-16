import { query } from "../../lib/db.mjs";
import { validateReadOnlySql } from "../sql_validator.mjs";

export async function runQueryDatabaseTool(parameters) {
  const { sql } = parameters ?? {};
  const validation = validateReadOnlySql(sql);
  const result = await query(validation.normalizedSql);
  return {
    sql: validation.normalizedSql,
    rowCount: result.rowCount,
    rows: result.rows,
    referencedTables: validation.referencedTables,
  };
}
