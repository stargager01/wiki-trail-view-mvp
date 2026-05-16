import { ALLOWED_QUERY_TABLES } from "./constants.mjs";

function normalizeWhitespace(sql) {
  return sql.replace(/\s+/g, " ").trim();
}

function stripTrailingSemicolon(sql) {
  return sql.replace(/;\s*$/, "").trim();
}

function isSingleSelectStatement(sql) {
  const trimmed = stripTrailingSemicolon(sql);
  if (trimmed.includes(";")) return false;
  return /^select\b/i.test(trimmed);
}

function extractReferencedTables(sql) {
  const tables = new Set();
  const regex = /\b(?:from|join)\s+([a-zA-Z_][a-zA-Z0-9_]*)\b/gi;
  let match;
  while ((match = regex.exec(sql)) !== null) {
    tables.add(match[1].toLowerCase());
  }
  return [...tables];
}

function isAggregationOrExistenceQuery(sql) {
  return /\b(count|sum|avg|min|max)\s*\(/i.test(sql) || /\bexists\s*\(/i.test(sql);
}

function extractLimit(sql) {
  const match = /\blimit\s+(\d+)\b/i.exec(sql);
  return match ? Number.parseInt(match[1], 10) : null;
}

export function validateReadOnlySql(sql) {
  if (typeof sql !== "string" || !sql.trim()) {
    throw new Error("SQL must be a non-empty string.");
  }

  const normalized = normalizeWhitespace(sql);
  if (!isSingleSelectStatement(normalized)) {
    throw new Error("Only a single SELECT statement is allowed.");
  }

  const lower = normalized.toLowerCase();
  for (const keyword of ["insert ", "update ", "delete ", "alter ", "drop ", "create ", "truncate ", "begin", "commit", "rollback"]) {
    if (lower.includes(keyword)) {
      throw new Error(`Disallowed SQL keyword detected: ${keyword.trim().toUpperCase()}`);
    }
  }

  const referencedTables = extractReferencedTables(normalized);
  const disallowed = referencedTables.filter((table) => !ALLOWED_QUERY_TABLES.includes(table));
  if (disallowed.length) {
    throw new Error(`Disallowed table(s): ${disallowed.join(", ")}`);
  }

  const rowReturning = !isAggregationOrExistenceQuery(normalized);
  const limit = extractLimit(normalized);
  if (rowReturning) {
    if (limit === null) {
      throw new Error("Row-returning SELECT queries must include LIMIT 50 or less.");
    }
    if (limit > 50) {
      throw new Error("LIMIT must be 50 or less.");
    }
  }

  return {
    normalizedSql: normalized,
    referencedTables,
    rowReturning,
    limit,
  };
}
