import { randomUUID } from "node:crypto";
import { rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { rebuildIndex } from "@/lib/agent/indexer";
import {
  hasBlob,
  saveIndexToBlob,
  uploadResumeToBlob,
} from "@/lib/agent/blob";
import { saveChunksToDisk } from "@/lib/agent/storage";

const RESUME_PATH = path.join(process.cwd(), "public", "resume.pdf");
const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;

export class UploadValidationError extends Error {
  status = 400;
}

export function getResumeMaxBytes() {
  const configured = Number(process.env.RESUME_MAX_BYTES);
  return Number.isFinite(configured) && configured > 0
    ? configured
    : DEFAULT_MAX_BYTES;
}

function isPdf(buffer: Buffer) {
  return buffer.subarray(0, 5).toString("utf8") === "%PDF-";
}

export async function readUploadedResume(req: Request) {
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

async function replaceLocalResume(buffer: Buffer) {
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

export async function updateResume(buffer: Buffer) {
  const maxBytes = getResumeMaxBytes();

  if (buffer.length === 0) {
    throw new UploadValidationError("Uploaded PDF is empty");
  }

  if (buffer.length > maxBytes) {
    throw new UploadValidationError(`Uploaded PDF exceeds ${maxBytes} bytes`);
  }

  if (!isPdf(buffer)) {
    throw new UploadValidationError("Uploaded file is not a valid PDF");
  }

  let resumePath = "/resume.pdf";
  if (hasBlob()) {
    resumePath = await uploadResumeToBlob(buffer);
  } else {
    await replaceLocalResume(buffer);
  }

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

  return {
    ok: true as const,
    path: resumePath,
    bytes: buffer.length,
    indexedChunks,
    updatedAt: new Date().toISOString(),
  };
}
