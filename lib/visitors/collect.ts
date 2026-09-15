import { createHmac, randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { userAgent } from "next/server";
import { storesRawIp } from "./config";
import { collectionVersion, type VisitorEvent } from "./types";

function headerText(headers: Headers, name: string, limit = 100): string | null {
  const value = headers.get(name);
  if (!value) return null;
  try {
    return decodeURIComponent(value).replace(/[\x00-\x1f\x7f]/g, "").slice(0, limit) || null;
  } catch {
    return null;
  }
}

function referrerHost(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.hostname.slice(0, 253) : null;
  } catch {
    return null;
  }
}

export function collectVisit(request: Request, referrer: unknown, eventId?: string): VisitorEvent | null {
  const agent = userAgent(request);
  if (agent.isBot) return null;
  const vercel = process.env.VERCEL === "1";
  const candidateIp = vercel
    ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim()
      || request.headers.get("x-forwarded-for")?.split(",")[0].trim()
    : null;
  const ip = candidateIp && isIP(candidateIp) ? candidateIp : null;
  const visitedAt = new Date().toISOString();
  const secret = process.env.VISITOR_ANALYTICS_SALT;
  if (!secret || secret.length < 32) throw new Error("Visitor salt is not configured");
  const visitorId = createHmac("sha256", secret)
    .update(`${visitedAt.slice(0, 10)}|${ip || randomUUID()}`)
    .digest("hex");
  const geo = (name: string) => vercel ? headerText(request.headers, name) : null;
  return {
    id: eventId || randomUUID(),
    visitedAt,
    visitorId,
    ip: storesRawIp() ? ip : null,
    country: geo("x-vercel-ip-country"),
    region: geo("x-vercel-ip-country-region"),
    city: geo("x-vercel-ip-city"),
    timezone: geo("x-vercel-ip-timezone"),
    path: "/",
    referrer: referrerHost(referrer),
    browser: agent.browser.name || "Unknown",
    os: agent.os.name || "Unknown",
    device: agent.device.type || "desktop",
    language: headerText(request.headers, "accept-language", 35)?.split(",")[0].split(";")[0] || null,
    collectionVersion: collectionVersion(storesRawIp()),
  };
}
