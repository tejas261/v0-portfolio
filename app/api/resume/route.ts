import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { getResumeBlobUrl } from "@/lib/agent/blob";
import {
  readUploadedResume,
  updateResume,
  UploadValidationError,
} from "@/lib/resume/update";

export const runtime = "nodejs";

function getBearerToken(req: NextRequest) {
  const authorization = req.headers.get("authorization");
  if (authorization?.startsWith("Bearer ")) {
    return authorization.slice("Bearer ".length);
  }

  return req.headers.get("x-resume-update-token");
}

function tokensMatch(received: string, expected: string) {
  const receivedBuffer = Buffer.from(received);
  const expectedBuffer = Buffer.from(expected);

  return (
    receivedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(receivedBuffer, expectedBuffer)
  );
}

export async function POST(req: NextRequest) {
  try {
    const expectedToken = process.env.RESUME_UPDATE_TOKEN;
    if (!expectedToken) {
      return NextResponse.json(
        { error: "Missing RESUME_UPDATE_TOKEN in environment" },
        { status: 500 }
      );
    }

    const receivedToken = getBearerToken(req);
    if (!receivedToken || !tokensMatch(receivedToken, expectedToken)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const buffer = await readUploadedResume(req);
    return NextResponse.json(await updateResume(buffer));
  } catch (err: unknown) {
    console.error("/api/resume error", err);
    if (err instanceof UploadValidationError) {
      const status = /exceeds \d+ bytes/.test(err.message) ? 413 : err.status;
      return NextResponse.json({ error: err.message }, { status });
    }

    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update resume" },
      { status: 500 }
    );
  }
}

export const PUT = POST;

// Stable URL for the latest resume: redirects to the Blob copy in production,
// or the bundled /resume.pdf locally. Append ?download=1 to force a download.
export async function GET(req: NextRequest) {
  const wantsDownload = new URL(req.url).searchParams.has("download");
  const blobUrl = await getResumeBlobUrl();

  if (blobUrl) {
    const target = wantsDownload ? `${blobUrl}?download=1` : blobUrl;
    return NextResponse.redirect(target);
  }

  return NextResponse.redirect(new URL("/resume.pdf", req.url));
}
