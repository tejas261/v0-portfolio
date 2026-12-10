import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getResumeFromBlob, hasBlob } from "@/lib/agent/blob";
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

// Preview and download both serve bytes from the same configured source.
export async function GET(req: NextRequest) {
  const wantsDownload = new URL(req.url).searchParams.has("download");
  let resume: Buffer | null;

  if (hasBlob()) {
    resume = await getResumeFromBlob();
    if (!resume) {
      return NextResponse.json(
        { error: "Resume not found in Blob storage" },
        { status: 404 }
      );
    }
  } else {
    try {
      resume = await readFile(path.join(process.cwd(), "public", "resume.pdf"));
    } catch (error) {
      if (
        error instanceof Error &&
        "code" in error &&
        error.code === "ENOENT"
      ) {
        return NextResponse.json({ error: "Resume not found" }, { status: 404 });
      }
      throw error;
    }
  }

  return new Response(new Uint8Array(resume), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": wantsDownload
        ? 'attachment; filename="tejas_resume.pdf"'
        : 'inline; filename="tejas_resume.pdf"',
      "Content-Type": "application/pdf",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
