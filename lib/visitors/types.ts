export type VisitorEvent = {
  id: string;
  visitedAt: string;
  visitorId: string;
  ip: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  timezone: string | null;
  path: string;
  referrer: string | null;
  browser: string;
  os: string;
  device: string;
  language: string | null;
  collectionVersion: string;
};

export type VisitorReport = {
  date: string;
  events: VisitorEvent[];
  summary: {
    visits: number;
    approximateVisitors: number;
    countries: number;
    mobileVisits: number;
  };
  dailyLimit: number;
};

export const RETENTION_DAYS = 30;
export const DAILY_LIMIT = 1000;

export function isVisitorEventId(value: unknown): value is string {
  return typeof value === "string"
    && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function collectionVersion(storeIp: boolean): string {
  return storeIp ? "visitors-v2-auto-raw-ip" : "visitors-v2-auto-hashed-ip";
}
