const API_URL = "https://api.mistral.ai/v1";
const MODEL_CACHE_MS = 5 * 60 * 1000;

export class MistralError extends Error {
  constructor(public readonly status: number) {
    super(`Mistral request failed (${status})`);
  }
}

export async function requestMistral(
  endpoint: string,
  apiKey: string,
  body?: unknown,
  timeoutMs = 6000
): Promise<unknown> {
  const response = await fetch(`${API_URL}/${endpoint}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new MistralError(response.status);
  }
  return response.json();
}

let cachedKey: string | undefined;
let availableModels: string[] = [];
let modelsExpireAt = 0;
let authRetryAt = 0;
const modelRetryAt = new Map<string, number>();

async function discoverModels(apiKey: string): Promise<string[]> {
  if (Date.now() < modelsExpireAt) return availableModels;
  modelsExpireAt = Date.now() + MODEL_CACHE_MS;
  try {
    const result = (await requestMistral("models", apiKey, undefined, 3000)) as {
      data?: { id?: string; capabilities?: { completion_chat?: boolean } }[];
    };
    availableModels = Array.isArray(result?.data)
      ? result.data
          .filter((model) => typeof model.id === "string" && model.capabilities?.completion_chat)
          .map((model) => model.id!)
          .sort((first, second) => {
            const priority = (model: string) =>
              /^(ministral|mistral-small)/.test(model) ? 0 : 1;
            return priority(first) - priority(second) || first.localeCompare(second);
          })
      : [];
  } catch {
    console.warn("Mistral model discovery unavailable; using configured fallbacks");
  }
  return availableModels;
}

export async function completeWithMistral(
  systemPrompt: string,
  userPrompt: string
): Promise<string | null> {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) return null;
  if (cachedKey !== apiKey) {
    cachedKey = apiKey;
    availableModels = [];
    modelsExpireAt = 0;
    authRetryAt = 0;
    modelRetryAt.clear();
  }
  if (Date.now() < authRetryAt) return null;

  const primary = process.env.MISTRAL_CHAT_MODEL?.trim() || "mistral-small-latest";
  const configured = (process.env.MISTRAL_CHAT_FALLBACK_MODELS || "")
    .split(",")
    .map((model) => model.trim())
    .filter(Boolean);
  const candidates = [...new Set([primary, ...configured, "mistral-small-latest"])];
  let discovered = false;
  let attempts = 0;

  for (let index = 0; index < candidates.length && attempts < 3; index += 1) {
    const model = candidates[index];
    if (Date.now() >= (modelRetryAt.get(model) || 0)) {
      attempts += 1;
      try {
        const result = (await requestMistral("chat/completions", apiKey, {
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.5,
          max_tokens: 400,
        })) as { choices?: { message?: { content?: unknown } }[] };
        const content = result?.choices?.[0]?.message?.content;
        if (typeof content === "string" && content.trim()) return content.trim();
        throw new Error("Empty or invalid completion");
      } catch (error) {
        const status = error instanceof MistralError ? error.status : undefined;
        console.warn("Mistral chat attempt unavailable", { model, status });
        if (status === 401) {
          authRetryAt = Date.now() + 60_000;
          return null;
        }
        modelRetryAt.set(
          model,
          Date.now() + (status === 403 || status === 404 ? MODEL_CACHE_MS : 60_000)
        );
      }
    }
    if (index === candidates.length - 1 && !discovered && attempts < 3) {
      discovered = true;
      const models = await discoverModels(apiKey);
      candidates.push(...models.filter((candidate) => !candidates.includes(candidate)));
    }
  }
  return null;
}
