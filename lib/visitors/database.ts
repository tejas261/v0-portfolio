import { Pool } from "pg";
import { attachDatabasePool } from "@vercel/functions";

const databaseState = globalThis as typeof globalThis & { visitorDatabasePool?: Pool };

export function databaseErrorCode(error: unknown): string {
  const cause = error instanceof Error && error.cause ? error.cause : error;
  if (cause && typeof cause === "object" && "code" in cause && typeof cause.code === "string"
    && /^[A-Z0-9_]{2,40}$/.test(cause.code)) return cause.code;
  if (cause instanceof Error) {
    if (/timeout|timed out/i.test(cause.message)) return "TIMEOUT";
    if (/connect to upstream database/i.test(cause.message)) return "UPSTREAM_CONNECTION_FAILED";
  }
  return "UNKNOWN";
}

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
    const connectionString = new URL(process.env.DB_URL!);
    if (connectionString.hostname.endsWith(".prisma.io")
      && connectionString.searchParams.get("sslmode") === "require"
      && connectionString.searchParams.get("uselibpqcompat") !== "true") {
      connectionString.searchParams.set("sslmode", "verify-full");
    }
    const pool = new Pool({
      connectionString: connectionString.toString(),
      max: 2,
      connectionTimeoutMillis: 3000,
      idleTimeoutMillis: 5000,
      query_timeout: 5000,
      allowExitOnIdle: true,
    });
    pool.on("error", (error) => console.warn("Visitor database connection unavailable", { code: databaseErrorCode(error) }));
    attachDatabasePool(pool);
    databaseState.visitorDatabasePool = pool;
  }
  return databaseState.visitorDatabasePool;
}
