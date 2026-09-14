# Portfolio chat resilience

`MISTRAL_API_KEY` enables AI answers. `MISTRAL_CHAT_MODEL` selects the primary
model (default: `mistral-small-latest`). Optionally set
`MISTRAL_CHAT_FALLBACK_MODELS` to a comma-separated, ordered list of models
approved for your account. No second provider or additional API key is required.

After a failed completion, chat tries configured alternatives and the default,
then discovers chat-capable models through Mistral's models endpoint, preferring
small models. Discovery does not guarantee subscription access: every attempt
is checked independently. A request makes at most three completion attempts,
with six-second timeouts and a three-second model-discovery timeout.

Rejected models (403/404) are skipped for five minutes. Other failed models are
skipped for one minute; a 401 pauses chat requests for that key for one minute.
These caches are per running server instance and reset when the key changes.

Embeddings are optional during index creation. Chat uses keyword search when
embeddings are missing, incompatible, or unavailable, rather than attempting
to rebuild the index on a visitor request. Query embeddings time out after
three seconds. If all chat models fail or no key is configured, visitors see
relevant portfolio excerpts, explicitly labeled as a fallback, or a friendly
message linking to the resume when no relevant content is available.

The UI uses a 30-second timeout and a safe message for network, HTTP, or invalid
response failures. Provider response bodies and configuration errors are never
included in chat error messages. Upstream failures can still occur; these
fallbacks prevent them from being shown as raw errors to visitors.
