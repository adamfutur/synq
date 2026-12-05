import assert from "node:assert/strict";
import { createOllamaEmbedder } from "./ollama-embeddings";
import { cosineSimilarity } from "./semantic-matching";

async function main() {
  const embed = createOllamaEmbedder();
  const [app, engineering, baking] = await embed(["building mobile apps", "software engineering", "baking chocolate cakes"]);
  const related = cosineSimilarity(app, engineering);
  const unrelated = cosineSimilarity(app, baking);
  console.log({ dimensions: app.length, related, unrelated });
  assert.ok(related > unrelated, "Expected related phrases to have higher similarity");
  console.log("Local AI embedding smoke test passed.");
}
main().catch(() => {
  console.error("Local embedding smoke test failed. Check Ollama is running, the configured model is downloaded, and OLLAMA_URL is correct.");
  process.exitCode = 1;
});
