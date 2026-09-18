import { NextResponse } from "next/server";
import { isVisitorAdmin } from "@/lib/visitors/auth";
import {
  readUploadedResume,
  updateResume,
  UploadValidationError,
} from "@/lib/resume/update";

export const runtime = "nodejs";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function POST(request: Request) {
  if (!isVisitorAdmin(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  }

  try {
    const buffer = await readUploadedResume(request);
    return NextResponse.json(await updateResume(buffer), { headers });
  } catch (err) {
    console.error("/api/admin/resume error", err);

    if (err instanceof UploadValidationError) {
      const status = /exceeds \d+ bytes/.test(err.message) ? 413 : err.status;
      return NextResponse.json({ error: err.message }, { status, headers });
    }

    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to update resume",
      },
      { status: 500, headers }
    );
  }
}
