export async function embedWithMistral(texts: string[]): Promise<number[][]> {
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
