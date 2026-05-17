import { randomUUID } from "node:crypto";
import path from "node:path";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { readTextFromPath } from "./text";
import { embedWithMistral } from "./embeddings";
import { saveChunksToDisk } from "./storage";
import { setChunks, type Chunk } from "./state";

const SOURCES = ["./public/resume.pdf", "./public/profile.md"];

export async function rebuildIndex(): Promise<Chunk[]> {
  const allChunks: Chunk[] = [];

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 800,
    chunkOverlap: 120,
  });

  for (const src of SOURCES) {
    const label = path.basename(src);
    let text: string;
    try {
      text = await readTextFromPath(src);
    } catch {
      console.warn(`rebuildIndex: skipping ${src} (unreadable)`);
      continue;
    }
    if (!text.trim()) continue;

    const docs = await splitter.createDocuments([text]);
    for (const doc of docs) {
      allChunks.push({ id: randomUUID(), text: doc.pageContent, source: label });
    }
  }

  if (allChunks.length === 0) {
    throw new Error("No content to index from sources");
  }

  const embeddings = await embedWithMistral(allChunks.map((c) => c.text));
  const chunks = allChunks.map((c, i) => ({ ...c, embedding: embeddings[i] }));

  setChunks(chunks);
  await saveChunksToDisk(chunks);

  return chunks;
}
