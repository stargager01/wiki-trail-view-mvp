import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import pg from "pg";

const { Pool } = pg;

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://postgres:postgres@127.0.0.1:5432/wiki_trail_view";

let pool;

export function getPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 30000,
    });
  }
  return pool;
}

export async function query(text, params = []) {
  return getPool().query(text, params);
}

export async function withTransaction(fn) {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function pingDatabase() {
  const result = await query("SELECT NOW() AS now");
  return result.rows[0];
}

export async function runSqlFile(filePath) {
  const absolutePath = resolve(filePath);
  const sql = await readFile(absolutePath, "utf8");
  return query(sql);
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}
