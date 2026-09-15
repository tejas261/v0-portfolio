import { NextResponse } from "next/server";
import { collectVisit } from "@/lib/visitors/collect";
import { storageConfigured, storesRawIp, visitorTrackingEnabled } from "@/lib/visitors/config";
import { saveVisit } from "@/lib/visitors/store";
import { collectionVersion, isVisitorEventId } from "@/lib/visitors/types";
import { databaseErrorCode } from "@/lib/visitors/database";

export const runtime = "nodejs";

function notRecorded(reason: string, status = 200) {
  return NextResponse.json({ recorded: false, reason }, { status, headers: { "Cache-Control": "no-store" } });
}

async function readBody(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > 4096) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  if (!visitorTrackingEnabled()) return notRecorded("disabled");
  if (!storageConfigured()) {
    console.warn("Visitor analytics storage configuration is incomplete");
    return notRecorded("unavailable", 503);
  }
  if (request.headers.get("dnt") === "1" || request.headers.get("sec-gpc") === "1") return notRecorded("privacy_preference");
  if (request.headers.get("origin") !== new URL(request.url).origin) return notRecorded("invalid_origin", 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return notRecorded("invalid_request", 400);
  if (Number(request.headers.get("content-length")) > 4096) return notRecorded("invalid_request", 400);
  let body: { collectionVersion?: string; path?: string; referrer?: unknown; eventId?: unknown } | null;
  try {
    body = await readBody(request) as typeof body;
  } catch {
    return notRecorded("invalid_request", 400);
  }
  if (body?.collectionVersion !== collectionVersion(storesRawIp()) || body?.path !== "/") return notRecorded("invalid_request", 400);
  if (body.eventId !== undefined && !isVisitorEventId(body.eventId)) return notRecorded("invalid_request", 400);
  try {
    const event = collectVisit(request, body.referrer, body.eventId as string | undefined);
    if (!event) return notRecorded("bot");
    const recorded = await saveVisit(event);
    if (!recorded) return notRecorded("limit_or_date");
    return NextResponse.json({ recorded: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.warn("Visitor analytics database write failed", { code: databaseErrorCode(error) });
    return notRecorded("unavailable", 503);
  }
}
