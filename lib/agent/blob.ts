import { put, list, get } from "@vercel/blob";
import type { Chunk } from "./state";

const RESUME_PATHNAME = "resume.pdf";
const INDEX_PATHNAME = "agent-index.json";

// Vercel Blob is only available when a read/write token is configured.
// In local dev (no token) callers fall back to the local filesystem.
export function hasBlob() {
  return !!process.env.BLOB_READ_WRITE_TOKEN;
}

async function findBlobUrl(pathname: string): Promise<string | null> {
  const { blobs } = await list({ prefix: pathname });
  const match = blobs.find((b) => b.pathname === pathname);
  return match?.url ?? null;
}

export async function uploadResumeToBlob(buffer: Buffer): Promise<string> {
  const { url } = await put(RESUME_PATHNAME, buffer, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/pdf",
    // Keep the CDN copy short-lived so a freshly uploaded resume is served promptly.
    cacheControlMaxAge: 60,
  });
  return url;
}

export async function getResumeBlobUrl(): Promise<string | null> {
  if (!hasBlob()) return null;
  try {
    return await findBlobUrl(RESUME_PATHNAME);
  } catch {
    return null;
  }
}

export async function downloadResumeFromBlob(): Promise<Buffer | null> {
  const url = await getResumeBlobUrl();
  if (!url) return null;
  try {
    const res = await fetch(`${url}?t=${Date.now()}`);
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  }
}

// The index is private — only the server reads it, so it isn't exposed at a
// guessable public URL like the resume is.
export async function saveIndexToBlob(chunks: Chunk[]): Promise<void> {
  const payload = JSON.stringify({
    version: 1,
    savedAt: new Date().toISOString(),
    chunks,
  });
  await put(INDEX_PATHNAME, payload, {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 0,
  });
}

export async function loadIndexFromBlob(): Promise<Chunk[] | null> {
  if (!hasBlob()) return null;
  try {
    // useCache: false so an updated index isn't masked by a stale CDN copy.
    const result = await get(INDEX_PATHNAME, {
      access: "private",
      useCache: false,
    });
    if (!result?.stream) return null;
    const parsed = await new Response(result.stream).json();
    return Array.isArray(parsed?.chunks) ? (parsed.chunks as Chunk[]) : null;
  } catch {
    return null;
  }
}
