BEGIN;

CREATE SCHEMA IF NOT EXISTS portfolio_analytics;

CREATE TABLE IF NOT EXISTS portfolio_analytics.visitor_events (
  id uuid PRIMARY KEY,
  visited_at timestamptz NOT NULL,
  visit_day date GENERATED ALWAYS AS ((visited_at AT TIME ZONE 'UTC')::date) STORED,
  visitor_id char(64) NOT NULL CHECK (visitor_id ~ '^[a-f0-9]{64}$'),
  ip inet,
  country varchar(2),
  region varchar(100),
  city varchar(100),
  timezone varchar(100),
  path text NOT NULL CHECK (path = '/'),
  referrer varchar(253),
  browser varchar(100) NOT NULL,
  os varchar(100) NOT NULL,
  device varchar(50) NOT NULL,
  language varchar(35),
  consent_version varchar(100) NOT NULL
);

CREATE INDEX IF NOT EXISTS visitor_events_day_time_idx
  ON portfolio_analytics.visitor_events (visit_day, visited_at DESC);

CREATE INDEX IF NOT EXISTS visitor_events_visitor_time_idx
  ON portfolio_analytics.visitor_events (visitor_id, visited_at DESC);

COMMIT;
