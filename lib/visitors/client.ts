import { isVisitorEventId } from "./types";

const inFlight = new Map<string, Promise<boolean>>();

type VisitRequest = {
  key: string;
  collectionVersion: string;
  referrer: string;
};

function readSession(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

async function sendVisit(visit: VisitRequest, shouldTrack: () => boolean): Promise<boolean> {
  if (readSession(visit.key) === "confirmed") return true;
  if (!shouldTrack()) return false;
  const pendingKey = `${visit.key}:pending`;
  const pending = readSession(pendingKey);
  const eventId = isVisitorEventId(pending) ? pending : crypto.randomUUID();
  try {
    sessionStorage.setItem(pendingKey, eventId);
  } catch {}

  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (!shouldTrack()) return false;
    try {
      const response = await fetch("/api/visitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: "/",
          referrer: visit.referrer,
          collectionVersion: visit.collectionVersion,
          eventId,
        }),
        keepalive: true,
        signal: AbortSignal.timeout(12_000),
      });
      if (response.status === 204) return false;
      if (response.ok) {
        const result = await response.json();
        if (result?.recorded === true) {
          try {
            sessionStorage.setItem(visit.key, "confirmed");
            sessionStorage.removeItem(pendingKey);
          } catch {}
          return true;
        }
        if (result?.recorded === false) return false;
      } else if (response.status !== 408 && response.status !== 429 && response.status < 500) {
        return false;
      }
    } catch {}
    if (attempt < 2 && shouldTrack()) {
      await new Promise((resolve) => setTimeout(resolve, 750 * (attempt + 1)));
    }
  }
  return false;
}

export function recordVisitor(visit: VisitRequest, shouldTrack: () => boolean): Promise<boolean> {
  const existing = inFlight.get(visit.key);
  if (existing) return existing;
  const request = sendVisit(visit, shouldTrack).finally(() => inFlight.delete(visit.key));
  inFlight.set(visit.key, request);
  return request;
}
