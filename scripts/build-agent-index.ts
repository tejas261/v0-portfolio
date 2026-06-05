import { rebuildIndex } from "../lib/agent/indexer";
import { saveChunksToDisk } from "../lib/agent/storage";

// Build-time seed: indexes the bundled resume + profile to a local
// .agent/index.json. At runtime the chat route prefers the Vercel Blob index
// (kept fresh on resume upload) and falls back to this bundled copy.
async function main() {
  console.log("Building .agent/index.json ...");
  const chunks = await rebuildIndex();
  await saveChunksToDisk(chunks);
  console.log(`Done — ${chunks.length} chunks saved to .agent/index.json`);
}

main().catch((err) => {
  console.error("build-agent-index failed:", err);
  process.exit(1);
});
