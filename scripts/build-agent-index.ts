import { randomUUID } from "node:crypto";
import path from "node:path";
import { promises as fs } from "node:fs";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";

const SOURCES = ["./public/profile.md"];

const DATA_DIR = path.resolve(process.cwd(), ".agent");
const INDEX_PATH = path.join(DATA_DIR, "index.json");

type Chunk = { id: string; text: string; embedding?: number[] };

async function readTextFromPath(p: string): Promise<string> {
  const ext = path.extname(p).toLowerCase();
  if (ext === ".md" || ext === ".txt") {
    return await fs.readFile(p, "utf8");
  }
  if (ext === ".pdf") {
    const pdfParse = (await import("pdf-parse")).default;
    const buf = await fs.readFile(p);
    const parsed = await pdfParse(buf);
    return parsed.text || "";
  }
  if (ext === ".docx") {
    const mammoth = await import("mammoth");
    const buf = await fs.readFile(p);
    const res = await mammoth.extractRawText({ buffer: buf });
    return res.value || "";
  }
  throw new Error(`Unsupported file type: ${ext}`);
}

async function embedWithMistral(texts: string[]): Promise<number[][]> {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) throw new Error("Missing MISTRAL_API_KEY in environment");
  const model = process.env.MISTRAL_EMBED_MODEL || "mistral-embed";
  const res = await fetch("https://api.mistral.ai/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model, input: texts }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Mistral Embeddings API error ${res.status}: ${errText}`);
  }
  const json: any = await res.json();
  const vectors = json?.data?.map((d: any) => d.embedding);
  if (!Array.isArray(vectors) || vectors.length !== texts.length) {
    throw new Error("Invalid embeddings response from Mistral");
  }
  return vectors as number[][];
}

async function main() {
  console.log("Building .agent/index.json ...");

  let combined = "";
  for (const p of SOURCES) {
    const text = await readTextFromPath(p);
    combined += `\n\n# Source: ${p}\n` + text;
  }

  if (!combined.trim()) {
    console.error("No content to index");
    process.exit(1);
  }

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 800,
    chunkOverlap: 120,
  });

  const docs = await splitter.createDocuments([combined]);
  const baseChunks: Chunk[] = docs.map((d) => ({
    id: randomUUID(),
    text: d.pageContent,
  }));

  const embeddings = await embedWithMistral(baseChunks.map((c) => c.text));
  const chunks: Chunk[] = baseChunks.map((c, i) => ({
    ...c,
    embedding: embeddings[i],
  }));

  await fs.mkdir(DATA_DIR, { recursive: true });
  const payload = { version: 1, savedAt: new Date().toISOString(), chunks };
  await fs.writeFile(INDEX_PATH, JSON.stringify(payload, null, 2), "utf8");

  console.log(`Done — ${chunks.length} chunks saved to ${INDEX_PATH}`);
}

main().catch((err) => {
  console.error("build-agent-index failed:", err);
  process.exit(1);
});
