import { NextResponse } from "next/server";
import { isVisitorAdmin } from "@/lib/visitors/auth";
import { storageConfigured } from "@/lib/visitors/config";
import { deleteVisits, getVisits } from "@/lib/visitors/store";
import { DAILY_LIMIT, RETENTION_DAYS, type VisitorReport } from "@/lib/visitors/types";

export const runtime = "nodejs";

const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };

function requestedDate(request: Request): string | null {
  const date = new URL(request.url).searchParams.get("date") || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const timestamp = Date.parse(`${date}T00:00:00Z`);
  const today = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== date) return null;
  return timestamp <= today && timestamp > today - RETENTION_DAYS * 86400000 ? date : null;
}

async function handle(request: Request, remove: boolean) {
  if (!isVisitorAdmin(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  }
  if (!storageConfigured()) {
    return NextResponse.json({ error: "Visitor storage is not configured. Check the server environment variables." }, { status: 503, headers });
  }
  const date = requestedDate(request);
  if (!date) return NextResponse.json({ error: "Select a date within the last 30 UTC days." }, { status: 400, headers });
  try {
    if (remove) {
      await deleteVisits(date);
      return NextResponse.json({ ok: true }, { headers });
    }
    const events = await getVisits(date);
    const report: VisitorReport = {
      date,
      events,
      dailyLimit: DAILY_LIMIT,
      summary: {
        visits: events.length,
        approximateVisitors: new Set(events.map((event) => event.visitorId)).size,
        countries: new Set(events.map((event) => event.country).filter(Boolean)).size,
        mobileVisits: events.filter((event) => event.device === "mobile" || event.device === "tablet").length,
      },
    };
    return NextResponse.json(report, { headers });
  } catch {
    console.warn("Visitor dashboard storage unavailable");
    return NextResponse.json({ error: "Visitor storage is temporarily unavailable. Try again shortly." }, { status: 503, headers });
  }
}

export async function GET(request: Request) {
  return handle(request, false);
}

export async function DELETE(request: Request) {
  return handle(request, true);
}
