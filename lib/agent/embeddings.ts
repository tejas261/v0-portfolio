import { requestMistral } from "./mistral";
import type { Chunk } from "./state";

export async function embedWithMistral(texts: string[], timeoutMs = 10_000): Promise<number[][]> {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) throw new Error("Missing MISTRAL_API_KEY in environment");
  const model = process.env.MISTRAL_EMBED_MODEL || "mistral-embed";
  const json = (await requestMistral("embeddings", apiKey, { model, input: texts }, timeoutMs)) as {
    data?: { index: number; embedding: number[] }[];
  };
  const entries = Array.isArray(json?.data)
    ? [...json.data].sort((first, second) => first.index - second.index)
    : [];
  if (entries.length !== texts.length || entries.some((entry, index) =>
    entry.index !== index || !Array.isArray(entry.embedding) ||
    !entry.embedding.length || !entry.embedding.every(Number.isFinite) ||
    entry.embedding.length !== entries[0].embedding.length
  )) {
    throw new Error("Invalid embeddings response from Mistral");
  }
  return entries.map((entry) => entry.embedding);
}

export async function addOptionalEmbeddings(chunks: Chunk[]): Promise<Chunk[]> {
  try {
    const embeddings = await embedWithMistral(chunks.map((chunk) => chunk.text));
    return chunks.map((chunk, index) => ({ ...chunk, embedding: embeddings[index] }));
  } catch {
    console.warn("Embeddings unavailable; retaining keyword-searchable index");
    return chunks;
  }
}

export function cosineSimilarity(a: number[], b: number[]) {
  let dot = 0;
  let a2 = 0;
  let b2 = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    dot += x * y;
    a2 += x * x;
    b2 += y * y;
  }
  if (!a2 || !b2) return 0;
  return dot / (Math.sqrt(a2) * Math.sqrt(b2));
}
