// Server-only client for a self-hosted Ollama instance. No API key or cloud fallback.
export function createOllamaEmbedder(
  baseUrl = process.env.OLLAMA_URL || "http://127.0.0.1:11434",
  model = process.env.OLLAMA_EMBED_MODEL || "all-minilm:22m",
  request: typeof fetch = fetch,
) {
  const endpoint = new URL("/api/embed", baseUrl);
  if (!["http:", "https:"].includes(endpoint.protocol) || endpoint.username || endpoint.password) {
    throw new Error("Invalid OLLAMA_URL");
  }
  // Permit only known local models; never allow a client to select a remote/cloud model.
  if (!["all-minilm:22m", "embeddinggemma:300m"].includes(model)) {
    throw new Error("Unsupported OLLAMA_EMBED_MODEL");
  }
  return async (texts: string[]): Promise<number[][]> => {
    if (!texts.length || texts.length > 31 || texts.some(text => !text.trim() || text.length > 2048)) {
      throw new Error("Invalid embedding batch");
    }
    const response = await request(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, input: texts, truncate: true }),
      signal: AbortSignal.timeout(30_000),
      redirect: "error",
    });
    if (!response.ok) throw new Error("Local embedding provider unavailable");
    const data: unknown = await response.json();
    if (!data || typeof data !== "object" || !("embeddings" in data) || !Array.isArray(data.embeddings)) {
      throw new Error("Invalid local embedding response");
    }
    const vectors = data.embeddings;
    const dimensions = model === "all-minilm:22m" ? 384 : 768;
    if (vectors.length !== texts.length || vectors.some(vector =>
      !Array.isArray(vector) || vector.length !== dimensions || !vector.every(Number.isFinite))) {
      throw new Error("Invalid local embedding vectors");
    }
    return vectors as number[][];
  };
}
