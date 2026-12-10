export const CHAT_UNAVAILABLE_MESSAGE =
  "Live chat is temporarily unavailable. Please try again shortly, or [view my resume](/api/resume) to learn about my work and experience.";

const STOP_WORDS = new Set(
  "a an and are as at be can could do does for from get have how i in is it me my of on or please tell that the their them there these they this to walk through what when where which who with would you your".split(" ")
);

export function scoreChunkKeyword(question: string, chunk: string): number {
  const tokenize = (text: string) => text.toLowerCase().match(/[a-z0-9]+/g) || [];
  const questionTokens = new Set(tokenize(question).filter((token) => !STOP_WORDS.has(token)));
  const chunkTokens = new Set(tokenize(chunk));
  let score = 0;
  for (const token of questionTokens) {
    if (chunkTokens.has(token)) score += 1;
  }
  return score;
}

export function portfolioFallback(question: string, chunks: { text: string }[]): string {
  const excerpts = chunks
    .flatMap((chunk) => chunk.text.split(/\n+|(?<=[.!?])\s+/))
    .map((text) => ({ text: text.trim(), score: scoreChunkKeyword(question, text) }))
    .filter((excerpt) => excerpt.text && excerpt.score > 0)
    .sort((first, second) => second.score - first.score);
  const unique = [...new Set(excerpts.map((excerpt) => excerpt.text))].slice(0, 3);
  if (!unique.length) return CHAT_UNAVAILABLE_MESSAGE;
  const quotes = unique.map((text) => `> ${text.length > 400 ? `${text.slice(0, 400)}…` : text}`);
  return `Live chat is temporarily unavailable, but here are relevant excerpts from my portfolio:\n\n${quotes.join("\n\n")}\n\n[View my resume](/api/resume)`;
}
