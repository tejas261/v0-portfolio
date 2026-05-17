import { rebuildIndex } from "../lib/agent/indexer";

async function main() {
  console.log("Building .agent/index.json ...");
  const chunks = await rebuildIndex();
  console.log(`Done — ${chunks.length} chunks saved to .agent/index.json`);
}

main().catch((err) => {
  console.error("build-agent-index failed:", err);
  process.exit(1);
});
