import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { purgeExpiredVisits } from "@/lib/visitors/store";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  const headers = { "Cache-Control": "private, no-store" };
  if (!secret || secret.length < 32 || !authorization || !timingSafeEqual(
    createHash("sha256").update(authorization).digest(),
    createHash("sha256").update(`Bearer ${secret}`).digest()
  )) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  }
  try {
    const deleted = await purgeExpiredVisits();
    return NextResponse.json({ ok: true, deleted }, { headers });
  } catch {
    console.warn("Visitor retention cleanup unavailable");
    return NextResponse.json({ error: "Visitor cleanup temporarily unavailable" }, { status: 503, headers });
  }
}
