# Visitor analytics with Prisma Postgres

Visitor records use PostgreSQL through the server-side `DB_URL` connection
string. Prisma Postgres is the database provider; the implementation uses the
`pg` driver, not Prisma ORM. Analytics starts automatically without an initial
dialog, while the footer settings, saved opt-outs, and browser privacy signals
remain available. The dashboard, login, optional raw-IP setting, and JSON
exports are unchanged.

## Database setup

1. Keep your pooled PostgreSQL connection string in `.env` as `DB_URL`.
   Use the connection string issued by Prisma Console; never commit it or use
   a `NEXT_PUBLIC_` variable. Keep TLS enabled for the hosted database.
2. Install dependencies and run `npm run db:migrate`. This applies the
   idempotent migration in `db/migrations/001_visitor_analytics.sql`.
   It creates only the `portfolio_analytics` schema, its `visitor_events` table,
   and two indexes. It does not reset, drop, or modify unrelated tables.
3. The migration uses `DB_DIRECT_URL` when supplied, otherwise `DB_URL`.
   This migration is one SQL transaction, so it also works through the supplied
   pooled endpoint. Use a direct connection for other migration/admin tooling
   that requires session-level state.
4. Open `/admin/visitors` and sign in. A successful login is independent of
   database availability; database errors are shown inside the dashboard.

The database role needs schema/table creation permissions for the migration.
At runtime it needs SELECT, INSERT, and DELETE permissions on the analytics
table. Data is stored in typed columns, including an `inet` column for optional
IP addresses and a generated UTC `visit_day` column for reporting.

## Environment variables

Set these locally and separately in **Vercel → Project → Settings → Environment
Variables → Production**, then redeploy:

```dotenv
DB_URL=YOUR_POOLED_POSTGRESQL_CONNECTION_STRING
VISITOR_ANALYTICS_ENABLED=true
VISITOR_ANALYTICS_SALT=INDEPENDENT_RANDOM_SECRET_AT_LEAST_32_CHARACTERS
VISITOR_ANALYTICS_ADMIN_USERNAME=YOUR_ADMIN_USERNAME
VISITOR_ANALYTICS_ADMIN_PASSWORD=YOUR_ADMIN_PASSWORD
VISITOR_ANALYTICS_STORE_IP=false
CRON_SECRET=ANOTHER_RANDOM_SECRET_AT_LEAST_32_CHARACTERS
```

Generate the salt and cron secret independently with `openssl rand -hex 32`.
Preserve an existing salt rather than regenerating it on each deployment.
Use a unique admin password of at least eight characters. Keep the username
free of colons. Do not reuse database/API credentials as an admin password.

Local settings can live in ignored `.env.local`, which takes precedence over
`.env`. Local files do not update Vercel's environment variables. The enabled
flag and full-IP privacy notice are embedded in the layout at build time;
redeploy when changing those settings. Run the migration for each target
database before deploying code that uses it; builds do not modify the database.

Custom collection runs on Vercel Production, not preview deployments.
For local testing, also set `VISITOR_ANALYTICS_ALLOW_LOCAL=true`; this is not
needed on Vercel. Local IP/geo values stay empty because forwarding headers are
trusted only on Vercel. Do not fake `VERCEL=1` outside a test harness.

The previous Redis variables and `VISITOR_ANALYTICS_ADMIN_TOKEN` are unused.
Existing Redis data is not imported automatically. If you had records there,
export them before decommissioning that service.

## Retention and limits

- Reports include today plus the preceding 29 UTC days.
- Each write transaction removes records outside this reporting window.
- `vercel.json` schedules `/api/cron/visitors` daily at midnight UTC so cleanup
  also runs when there are no new visits. Set `CRON_SECRET` in Vercel; the cron
  request must include that secret as a Bearer token. Missing/wrong secrets
  cannot delete records. Check the Vercel cron logs after deployment.
- Expired records are excluded from reports even before physical cleanup.
  Scheduling delays, downtime, or a missing cron secret can delay deletion;
  this is scheduled cleanup, not a database TTL. Backups and downloaded
  exports have separate retention controlled by their owners/providers.
- At most 1,000 visits per UTC day and five accepted visits per daily IP hash
  in a rolling five-minute window. A transaction-scoped PostgreSQL advisory
  lock serializes each day's inserts, preserving these limits across concurrent
  function instances. Duplicate event IDs are ignored.
- The browser automatically sends at most one homepage visit per tab and UTC
  day unless opted out. These are recorded visits, not a complete user list.

The browser marks a visit as confirmed only after the API acknowledges a
committed database record. Network failures and transient HTTP errors get up
to three attempts, with a 12-second timeout per request and short backoff.
Retries reuse a pending event UUID stored in sessionStorage, so a lost response
does not duplicate a committed visit. Failed attempts remain eligible on the
next page load; legacy unconfirmed `1` markers no longer suppress collection.

The pool is reused across warm invocations, limited to two connections per
instance, and attached to Vercel's pool lifecycle support. Acquiring a connection
times out after three seconds; write transactions set a four-second statement
timeout and a five-second idle timeout using `SET LOCAL` (not unsupported
connection-startup parameters). Client-side query waits time out after five
seconds. Transactions roll back on failure and
discard unhealthy connections. Collection failures never block the portfolio.
Use the pooled connection for runtime traffic and monitor the database plan's
connection/storage/usage limits. Application limits are not a DDoS or billing
guarantee.

For Prisma pooled URLs, `sslmode=require` is normalized to `verify-full` unless
libpq compatibility was explicitly requested. This preserves the driver's
existing certificate verification and avoids its SSL-mode deprecation warning.

## Troubleshooting missing visits

- Inspect the browser Network request to `/api/visitors`. HTTP 200 with
  `recorded: true` confirms persistence (including an already saved retry).
- `recorded: false` includes a reason for skips such as `disabled`,
  `privacy_preference`, `bot`, or `limit_or_date`. Invalid requests return
  HTTP 400/403; unavailable storage returns HTTP 503 rather than a misleading
  success. Collection errors do not display a visitor-facing dialog.
- Database failures log a sanitized error code in Vercel function logs, never
  connection strings, SQL, raw exception messages, or visitor data.
- If no request is sent, check saved Privacy settings, browser Do Not Track /
  Global Privacy Control, blockers, and whether this tab already has a confirmed
  visit today. Admin pages and preview deployments are not collected.
- Deploy the updated code before retesting production. Existing saved opt-outs
  remain respected; enable analytics in Privacy settings if you opted out.

## Dashboard and direct analysis

The shadcn dashboard at `/admin/visitors` has a UTC date selector, overview cards,
hourly activity, country/referrer breakdowns, search, device filters, 20-row
pagination, full-day JSON export, and confirmed day deletion. Export includes
all retained rows for the selected day, regardless of UI filters.

You can also query the table using your authenticated PostgreSQL client or
database console, for example:

```sql
SELECT visit_day, country, browser, count(*) AS visits
FROM portfolio_analytics.visitor_events
WHERE visit_day >= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - 29
GROUP BY visit_day, country, browser
ORDER BY visit_day DESC, visits DESC;
```

## Privacy and authentication

Both the existing Vercel Web Analytics component and the configured custom
collector start by default without an initial dialog. The settings panel opens
only when a visitor selects “Privacy settings”. Do Not Track / Global Privacy
Control disables tracking. Explicit preferences use the stable
`portfolio:analytics-preference` key; opt-outs saved by the earlier consent
dialog are honored unless the visitor explicitly enables analytics again.
Opt-outs also persist across changes to raw-IP mode. No acceptance preference
is written merely because automatic collection starts.

New events use a `visitors-v2-auto-*` collection policy version. The API/export
field is `collectionVersion`; the database retains its existing
`consent_version` column for compatibility with older records. This marker
describes collection behavior, not evidence of consent. No schema migration
or changes to existing records are needed.

The custom log records time, homepage path, a daily secret-keyed IP hash,
approximate location, browser/OS families, device category, language, referrer
hostname, and collection policy version. Raw IP storage is off by default. No GPS, full
user-agent, query strings, chat text, names, email addresses, or cross-site IDs
are stored. Hashing is pseudonymization, not a guarantee of anonymity. Shared
IPs, VPNs, privacy preferences, and blockers affect the counts. Review `/privacy` and your
obligations before enabling collection; this is not legal-compliance advice.

Login, reads, and deletions check HTTP Basic username/password credentials on
the server. The app holds credentials only in tab memory and never writes them
to URLs, cookies, localStorage, or sessionStorage. Your own password manager
may offer to save them. Lock/reload clears access; rotating the password and
redeploying invalidates the old credentials. API responses use private no-store.
HTTPS is required in production; Basic auth encodes but does not encrypt.
Use Vercel Firewall rules for `/api/admin/*` to restrict password guessing.

Database URLs, credentials, raw errors, and visitor rows are not logged by this
feature. Hosting/security logs, Vercel Web Analytics, database backups, and
downloaded exports are separate from this visitor table.

## References

- https://www.prisma.io/docs/postgres/database/connecting-to-your-database
- https://node-postgres.com/features/transactions
- https://vercel.com/docs/cron-jobs/manage-cron-jobs
- https://vercel.com/kb/guide/connection-pooling-with-functions
