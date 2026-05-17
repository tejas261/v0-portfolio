import { NextRequest, NextResponse } from "next/server";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { setChunks, type Chunk } from "@/lib/agent/state";
import { readTextFromPath } from "@/lib/agent/text";
import { saveChunksToDisk, getIndexPath } from "@/lib/agent/storage";
import { embedWithMistral } from "@/lib/agent/embeddings";

export const runtime = "nodejs";

type BuildBody =
  | { paths: string[] }
  | { text: string }
  | { sources: Array<{ path?: string; text?: string }> };

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as BuildBody;

    const sections: { label: string; text: string }[] = [];

    if ("paths" in body && Array.isArray(body.paths)) {
      for (const p of body.paths) {
        const t = await readTextFromPath(p);
        sections.push({ label: path.basename(p), text: t });
      }
    } else if ("text" in body && typeof body.text === "string") {
      sections.push({ label: "inline", text: body.text });
    } else if ("sources" in body && Array.isArray(body.sources)) {
      for (const s of body.sources) {
        if (s.text) {
          sections.push({ label: "inline", text: s.text });
        } else if (s.path) {
          const t = await readTextFromPath(s.path);
          sections.push({ label: path.basename(s.path), text: t });
        }
      }
    } else {
      return NextResponse.json(
        {
          error:
            "Provide { paths: string[] } or { text: string } or { sources: {path|text}[] }",
        },
        { status: 400 }
      );
    }

    if (!sections.some((s) => s.text.trim())) {
      return NextResponse.json(
        { error: "No content to index" },
        { status: 400 }
      );
    }

    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 800,
      chunkOverlap: 120,
    });

    const allChunks: Chunk[] = [];
    for (const section of sections) {
      if (!section.text.trim()) continue;
      const docs = await splitter.createDocuments([section.text]);
      for (const d of docs) {
        allChunks.push({
          id: randomUUID(),
          text: d.pageContent,
          source: section.label,
        });
      }
    }

    const embeddings = await embedWithMistral(allChunks.map((c) => c.text));
    const chunks: Chunk[] = allChunks.map((c, i) => ({
      ...c,
      embedding: embeddings[i],
    }));

    setChunks(chunks);
    await saveChunksToDisk(chunks);

    return NextResponse.json({
      ok: true,
      chunks: chunks.length,
      storedAt: getIndexPath(),
      embeddingModel: process.env.MISTRAL_EMBED_MODEL || "mistral-embed",
    });
  } catch (err: any) {
    console.error("/api/agent/build error", err);
    return NextResponse.json(
      { error: err?.message || "Failed to build index" },
      { status: 500 }
    );
  }
}
