import { randomUUID } from "node:crypto";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { readTextFromPath, readPdfFromBuffer } from "./text";
import { embedWithMistral } from "./embeddings";
import { downloadResumeFromBlob } from "./blob";
import { setChunks, type Chunk } from "./state";

const PROFILE_PATH = "./public/profile.md";
const LOCAL_RESUME_PATH = "./public/resume.pdf";

async function resolveResumeText(resumeBuffer?: Buffer): Promise<string> {
  // Prefer a freshly uploaded buffer, then Blob, then the bundled local copy.
  if (resumeBuffer) return readPdfFromBuffer(resumeBuffer);

  const fromBlob = await downloadResumeFromBlob();
  if (fromBlob) return readPdfFromBuffer(fromBlob);

  try {
    return await readTextFromPath(LOCAL_RESUME_PATH);
  } catch {
    return "";
  }
}

/**
 * Build the agent index from the resume + profile and load it into memory.
 * Returns the chunks; the caller decides where to persist them (local disk
 * at build time, Vercel Blob at runtime).
 */
export async function rebuildIndex(opts?: {
  resumeBuffer?: Buffer;
}): Promise<Chunk[]> {
  const sections: { label: string; text: string }[] = [];

  const resumeText = await resolveResumeText(opts?.resumeBuffer);
  if (resumeText.trim()) {
    sections.push({ label: "resume.pdf", text: resumeText });
  }

  try {
    const profileText = await readTextFromPath(PROFILE_PATH);
    if (profileText.trim()) {
      sections.push({ label: "profile.md", text: profileText });
    }
  } catch {
    // profile.md is optional
  }

  if (sections.length === 0) {
    throw new Error("No content to index from resume or profile");
  }

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 800,
    chunkOverlap: 120,
  });

  const baseChunks: Chunk[] = [];
  for (const section of sections) {
    const docs = await splitter.createDocuments([section.text]);
    for (const doc of docs) {
      baseChunks.push({
        id: randomUUID(),
        text: doc.pageContent,
        source: section.label,
      });
    }
  }

  const embeddings = await embedWithMistral(baseChunks.map((c) => c.text));
  const chunks = baseChunks.map((c, i) => ({ ...c, embedding: embeddings[i] }));

  setChunks(chunks);
  return chunks;
}
