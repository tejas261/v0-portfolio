import { put, list } from "@vercel/blob";
import type { Chunk } from "./state";

const RESUME_PATHNAME = "resume.pdf";
const INDEX_PATHNAME = "agent-index.json";

// Vercel Blob is available when either a static read/write token is set, or a
// store id is present (the SDK then authenticates via the OIDC token Vercel
// injects into functions at runtime). In local dev neither is set, so callers
// fall back to the local filesystem.
export function hasBlob() {
  return !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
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

export async function getResumeFromBlob(): Promise<Buffer | null> {
  if (!hasBlob()) return null;

  const url = await findBlobUrl(RESUME_PATHNAME);
  if (!url) return null;

  const response = await fetch(`${url}?t=${Date.now()}`, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Failed to fetch resume from Blob (${response.status})`);
  }

  return Buffer.from(await response.arrayBuffer());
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

export async function saveIndexToBlob(chunks: Chunk[]): Promise<void> {
  const payload = JSON.stringify({
    version: 1,
    savedAt: new Date().toISOString(),
    chunks,
  });
  await put(INDEX_PATHNAME, payload, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 0,
  });
}

export async function loadIndexFromBlob(): Promise<Chunk[] | null> {
  if (!hasBlob()) return null;
  try {
    const url = await findBlobUrl(INDEX_PATHNAME);
    if (!url) return null;
    // Cache-bust so an updated index isn't masked by a stale CDN copy.
    const res = await fetch(`${url}?t=${Date.now()}`);
    if (!res.ok) return null;
    const parsed = await res.json();
    return Array.isArray(parsed?.chunks) ? (parsed.chunks as Chunk[]) : null;
  } catch {
    return null;
  }
}
