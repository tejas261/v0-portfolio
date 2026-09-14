import { readFile } from "node:fs/promises";
import nextEnv from "@next/env";
import pg from "pg";

nextEnv.loadEnvConfig(process.cwd(), true, { info() {}, error() {} });

async function main() {
  const connectionString = process.env.DB_DIRECT_URL || process.env.DB_URL;
  if (!connectionString || !/^postgres(ql)?:\/\//.test(connectionString)) {
    throw new Error("Set DB_URL (or DB_DIRECT_URL) to a PostgreSQL connection string");
  }
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10000, query_timeout: 30000 });
  try {
    await client.connect();
    const migration = await readFile(new URL("../db/migrations/001_visitor_analytics.sql", import.meta.url), "utf8");
    await client.query(migration);
    console.log("Visitor analytics schema is ready. Unrelated schemas and tables were not modified.");
  } finally {
    await client.end();
  }
}

main().catch(() => {
  console.error("Visitor migration failed. Check DB_URL, database connectivity, and schema-creation permissions.");
  process.exitCode = 1;
});
