import { NextRequest, NextResponse } from "next/server";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { rebuildIndex } from "@/lib/agent/indexer";
import {
  hasBlob,
  uploadResumeToBlob,
  saveIndexToBlob,
  getResumeBlobUrl,
} from "@/lib/agent/blob";
import { saveChunksToDisk } from "@/lib/agent/storage";

export const runtime = "nodejs";

const RESUME_PATH = path.join(process.cwd(), "public", "resume.pdf");
const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;

class UploadValidationError extends Error {
  status = 400;
}

function getMaxBytes() {
  const configured = Number(process.env.RESUME_MAX_BYTES);
  return Number.isFinite(configured) && configured > 0
    ? configured
    : DEFAULT_MAX_BYTES;
}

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

function isPdf(buffer: Buffer) {
  return buffer.subarray(0, 5).toString("utf8") === "%PDF-";
}

async function readPdfUpload(req: NextRequest) {
  const contentType = req.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new UploadValidationError(
        "Missing PDF file. Upload it as multipart field `file`."
      );
    }

    return Buffer.from(await file.arrayBuffer());
  }

  if (
    contentType.includes("application/pdf") ||
    contentType.includes("application/octet-stream")
  ) {
    return Buffer.from(await req.arrayBuffer());
  }

  throw new UploadValidationError(
    "Unsupported content type. Send multipart/form-data with `file`, or a raw application/pdf body."
  );
}

async function replaceResume(buffer: Buffer) {
  const tempPath = path.join(
    path.dirname(RESUME_PATH),
    `.resume-${randomUUID()}.pdf`
  );

  await writeFile(tempPath, buffer, { mode: 0o644 });

  try {
    await rename(tempPath, RESUME_PATH);
  } catch (error) {
    await unlink(tempPath).catch(() => undefined);
    throw error;
  }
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

    const buffer = await readPdfUpload(req);
    const maxBytes = getMaxBytes();

    if (buffer.length === 0) {
      return NextResponse.json(
        { error: "Uploaded PDF is empty" },
        { status: 400 }
      );
    }

    if (buffer.length > maxBytes) {
      return NextResponse.json(
        {
          error: `Uploaded PDF exceeds ${maxBytes} bytes`,
        },
        { status: 413 }
      );
    }

    if (!isPdf(buffer)) {
      return NextResponse.json(
        { error: "Uploaded file is not a valid PDF" },
        { status: 400 }
      );
    }

    // Persist the resume: Vercel Blob in production, local disk in dev.
    let resumePath = "/resume.pdf";
    if (hasBlob()) {
      resumePath = await uploadResumeToBlob(buffer);
    } else {
      await replaceResume(buffer);
    }

    // Rebuild the agent index from the uploaded resume + profile.
    let indexedChunks: number | undefined;
    try {
      const chunks = await rebuildIndex({ resumeBuffer: buffer });
      if (hasBlob()) {
        await saveIndexToBlob(chunks);
      } else {
        await saveChunksToDisk(chunks);
      }
      indexedChunks = chunks.length;
    } catch (err) {
      console.error("Agent index rebuild after resume upload failed:", err);
    }

    return NextResponse.json({
      ok: true,
      path: resumePath,
      bytes: buffer.length,
      indexedChunks,
      updatedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    console.error("/api/resume error", err);
    if (err instanceof UploadValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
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
