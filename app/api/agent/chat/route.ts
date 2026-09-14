import { NextRequest, NextResponse } from "next/server";
import { getChunks, hasChunks, setChunks } from "@/lib/agent/state";
import { loadChunksFromDisk } from "@/lib/agent/storage";
import { cosineSimilarity, embedWithMistral } from "@/lib/agent/embeddings";
import { getResumeBlobUrl, loadIndexFromBlob } from "@/lib/agent/blob";
import { completeWithMistral } from "@/lib/agent/mistral";
import { CHAT_UNAVAILABLE_MESSAGE, portfolioFallback, scoreChunkKeyword } from "@/lib/agent/fallback";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const question = body?.question;
  if (typeof question !== "string" || !question.trim() || question.length > 2000) {
    return NextResponse.json(
      { error: "Please enter a question between 1 and 2,000 characters." },
      { status: 400 }
    );
  }
  try {
    const q = question.toLowerCase();
    if (
      /\b(resume|cv)\b/.test(q) &&
      /\b(link|download|pdf|send|share|get)\b/.test(q)
    ) {
      const resumeUrl = (await getResumeBlobUrl()) || "/resume.pdf";
      return NextResponse.json({
        answer: `Here you go — [Download my resume](${resumeUrl}).`,
      });
    }

    // Load the index: in-memory cache → Vercel Blob → bundled local copy.
    if (!hasChunks()) {
      const fromBlob = await loadIndexFromBlob();
      if (fromBlob && fromBlob.length) {
        setChunks(fromBlob);
      }
    }

    if (!hasChunks()) {
      const disk = await loadChunksFromDisk();
      if (disk && disk.length) {
        setChunks(disk);
      }
    }

    if (!hasChunks()) {
      return NextResponse.json({ answer: CHAT_UNAVAILABLE_MESSAGE });
    }

    const chunks = getChunks();
    let ranked = chunks
      .map((chunk) => ({
        text: chunk.text,
        source: chunk.source,
        s: scoreChunkKeyword(question, chunk.text),
      }))
      .sort((first, second) => second.s - first.s)
      .slice(0, 8);
    const firstWithEmb = chunks.find((c) => Array.isArray(c.embedding));
    if (firstWithEmb?.embedding && process.env.MISTRAL_API_KEY) {
      try {
        const [questionVector] = await embedWithMistral([question], 3000);
        if (chunks.some((chunk) => !chunk.embedding || chunk.embedding.length !== questionVector.length)) {
          throw new Error("Incompatible embeddings");
        }
        ranked = chunks
          .map((chunk) => ({
            text: chunk.text,
            source: chunk.source,
            s: cosineSimilarity(questionVector, chunk.embedding!),
          }))
          .sort((first, second) => second.s - first.s)
          .slice(0, 8);
      } catch {
        console.warn("Semantic search unavailable; using keyword search");
      }
    }

    const context = ranked
      .map((r, i) => {
        const label = r.source ? `Source: ${r.source} — Chunk ${i + 1}` : `Chunk ${i + 1}`;
        return `[[${label}]]\n${r.text}`;
      })
      .join("\n\n");

    const systemPrompt = `You are Tejas M — a software engineer based in Bengaluru, India. You are answering questions on your personal portfolio website. Visitors may ask about your work experience, skills, education, projects, or interests.

Rules:
- Answer in first person as Tejas.
- Use only the provided context. If the answer isn't there, say you don't know.
- Be concise — max 3-4 sentences.
- Sound natural and conversational, not like an AI.
- When relevant, mention specific technologies, projects, or companies from the context.`;

    const userPrompt = `Question: ${question}\n\nContext:\n${context}`;

    const answer = (await completeWithMistral(systemPrompt, userPrompt))
      || portfolioFallback(question, chunks);

    return NextResponse.json({ answer });
  } catch {
    console.error("/api/agent/chat unavailable; returning portfolio fallback");
    return NextResponse.json({ answer: CHAT_UNAVAILABLE_MESSAGE });
  }
}
