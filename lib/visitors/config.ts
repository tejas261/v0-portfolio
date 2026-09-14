import { adminAuthConfigured } from "./auth";
import { databaseConfigured } from "./database";

export function visitorTrackingEnabled(): boolean {
  const allowedEnvironment = process.env.VERCEL === "1"
    ? process.env.VERCEL_ENV === "production"
    : process.env.VISITOR_ANALYTICS_ALLOW_LOCAL === "true";
  return process.env.VISITOR_ANALYTICS_ENABLED === "true" && allowedEnvironment;
}

export function storesRawIp(): boolean {
  return process.env.VISITOR_ANALYTICS_STORE_IP === "true";
}

export function storageConfigured(): boolean {
  return Boolean(
    databaseConfigured() &&
    (process.env.VISITOR_ANALYTICS_SALT?.length || 0) >= 32 &&
    adminAuthConfigured()
  );
}
