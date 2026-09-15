import { NextResponse } from "next/server";
import { collectVisit } from "@/lib/visitors/collect";
import { storageConfigured, storesRawIp, visitorTrackingEnabled } from "@/lib/visitors/config";
import { saveVisit } from "@/lib/visitors/store";
import { collectionVersion } from "@/lib/visitors/types";

export const runtime = "nodejs";

function ignored() {
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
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
  if (!visitorTrackingEnabled() || !storageConfigured()) return ignored();
  if (request.headers.get("dnt") === "1" || request.headers.get("sec-gpc") === "1") return ignored();
  if (request.headers.get("origin") !== new URL(request.url).origin) return ignored();
  if (!request.headers.get("content-type")?.startsWith("application/json")) return ignored();
  if (Number(request.headers.get("content-length")) > 4096) return ignored();
  try {
    const body = await readBody(request) as { collectionVersion?: string; path?: string; referrer?: unknown } | null;
    if (body?.collectionVersion !== collectionVersion(storesRawIp()) || body?.path !== "/") return ignored();
    const event = collectVisit(request, body.referrer);
    if (event) await saveVisit(event);
  } catch {
    console.warn("Visitor analytics unavailable; visit skipped");
  }
  return ignored();
}
