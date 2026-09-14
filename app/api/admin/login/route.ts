import { NextResponse } from "next/server";
import { isVisitorAdmin } from "@/lib/visitors/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
  if (!isVisitorAdmin(request)) {
    return NextResponse.json({ error: "Invalid username or password" }, { status: 401, headers });
  }
  return NextResponse.json({ ok: true }, { headers });
}
