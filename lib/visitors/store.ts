import { z } from "zod";
import { getVisitorDatabase } from "./database";
import { DAILY_LIMIT, RETENTION_DAYS, type VisitorEvent } from "./types";

const storedEvent = z.object({
  id: z.string().uuid(),
  visitedAt: z.string().datetime(),
  visitorId: z.string().regex(/^[a-f0-9]{64}$/),
  ip: z.string().nullable(),
  country: z.string().nullable(),
  region: z.string().nullable(),
  city: z.string().nullable(),
  timezone: z.string().nullable(),
  path: z.literal("/"),
  referrer: z.string().nullable(),
  browser: z.string(),
  os: z.string(),
  device: z.string(),
  language: z.string().nullable(),
  collectionVersion: z.string(),
});

const PURGE_EXPIRED = `
  DELETE FROM portfolio_analytics.visitor_events
  WHERE visit_day < (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - ($1::int - 1)
`;

export async function saveVisit(event: VisitorEvent): Promise<boolean> {
  const visit = storedEvent.parse(event);
  const date = visit.visitedAt.slice(0, 10);
  const dayNumber = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86400000);
  const client = await getVisitorDatabase().connect();
  let failed = false;
  try {
    await client.query("BEGIN; SET LOCAL statement_timeout = '4s'; SET LOCAL idle_in_transaction_session_timeout = '5s'");
    await client.query("SELECT pg_advisory_xact_lock(913704, $1::int)", [dayNumber]);
    await client.query(PURGE_EXPIRED, [RETENTION_DAYS]);
    const result = await client.query(`
      WITH inserted AS (
      INSERT INTO portfolio_analytics.visitor_events (
        id, visited_at, visitor_id, ip, country, region, city, timezone,
        path, referrer, browser, os, device, language, consent_version
      )
      SELECT $1::uuid, $2::timestamptz, $3, $4::inet, $5, $6, $7, $8,
             $9, $10, $11, $12, $13, $14, $15
      WHERE $16::date = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date
        AND (SELECT count(*) FROM portfolio_analytics.visitor_events WHERE visit_day = $16::date) < $17
        AND (SELECT count(*) FROM portfolio_analytics.visitor_events
             WHERE visitor_id = $3 AND visited_at >= CURRENT_TIMESTAMP - INTERVAL '5 minutes') < 5
      ON CONFLICT (id) DO NOTHING
      RETURNING id
      )
      SELECT EXISTS (SELECT 1 FROM inserted)
          OR EXISTS (SELECT 1 FROM portfolio_analytics.visitor_events WHERE id = $1::uuid) AS recorded
    `, [
      visit.id, visit.visitedAt, visit.visitorId, visit.ip, visit.country, visit.region,
      visit.city, visit.timezone, visit.path, visit.referrer, visit.browser, visit.os,
      visit.device, visit.language, visit.collectionVersion, date, DAILY_LIMIT,
    ]);
    await client.query("COMMIT");
    return result.rows[0]?.recorded === true;
  } catch (error) {
    failed = true;
    await client.query("ROLLBACK").catch(() => {});
    throw new Error("Visitor database write failed", { cause: error });
  } finally {
    client.release(failed);
  }
}

export async function getVisits(date: string): Promise<VisitorEvent[]> {
  const result = await getVisitorDatabase().query(`
    SELECT id::text, visited_at AS "visitedAt", visitor_id AS "visitorId",
           host(ip) AS ip, country, region, city, timezone, path, referrer,
           browser, os, device, language, consent_version AS "collectionVersion"
    FROM portfolio_analytics.visitor_events
    WHERE visit_day = $1::date
      AND visit_day >= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - ($2::int - 1)
      AND visit_day <= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date
    ORDER BY visited_at DESC, id DESC
    LIMIT $3
  `, [date, RETENTION_DAYS, DAILY_LIMIT]);
  return result.rows.map((record) => storedEvent.parse({
    ...record,
    visitedAt: record.visitedAt.toISOString(),
  }));
}

export async function deleteVisits(date: string): Promise<void> {
  await getVisitorDatabase().query(
    "DELETE FROM portfolio_analytics.visitor_events WHERE visit_day = $1::date",
    [date]
  );
}

export async function purgeExpiredVisits(): Promise<number> {
  const result = await getVisitorDatabase().query(PURGE_EXPIRED, [RETENTION_DAYS]);
  return result.rowCount || 0;
}
