import { Pool } from "pg";
import { attachDatabasePool } from "@vercel/functions";

const databaseState = globalThis as typeof globalThis & { visitorDatabasePool?: Pool };

export function databaseConfigured(): boolean {
  try {
    const url = new URL(process.env.DB_URL || "");
    return url.protocol === "postgres:" || url.protocol === "postgresql:";
  } catch {
    return false;
  }
}

export function getVisitorDatabase(): Pool {
  if (!databaseConfigured()) throw new Error("DB_URL is not configured for PostgreSQL");
  if (!databaseState.visitorDatabasePool) {
    const pool = new Pool({
      connectionString: process.env.DB_URL,
      max: 2,
      connectionTimeoutMillis: 3000,
      idleTimeoutMillis: 5000,
      query_timeout: 5000,
      allowExitOnIdle: true,
    });
    pool.on("error", () => console.warn("Visitor database connection unavailable"));
    attachDatabasePool(pool);
    databaseState.visitorDatabasePool = pool;
  }
  return databaseState.visitorDatabasePool;
}
