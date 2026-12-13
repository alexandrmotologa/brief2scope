export type AIProviderName =
  | "gemini"
  | "openai"
  | "anthropic"
  | "deterministic";

export interface ResolvedAIConfig {
  provider: AIProviderName;
  apiKey: string | null;
  mode: "server" | "byok" | "deterministic";
}

function normalizeProvider(raw: string | null | undefined): AIProviderName | "auto" {
  const val = (raw ?? "").trim().toLowerCase();
  if (val === "gemini" || val === "openai" || val === "anthropic" || val === "deterministic") {
    return val;
  }
  return "auto";
}

export function resolveAIConfig(headers?: Headers): ResolvedAIConfig {
  const byokKey = headers?.get("x-api-key")?.trim() || null;
  const headerProvider = normalizeProvider(headers?.get("x-ai-provider"));

  if (headerProvider === "deterministic") {
    return { provider: "deterministic", apiKey: null, mode: "deterministic" };
  }

  if (byokKey) {
    const provider: AIProviderName =
      headerProvider !== "auto"
        ? headerProvider
        : byokKey.startsWith("sk-ant-")
          ? "anthropic"
          : byokKey.startsWith("sk-")
            ? "openai"
            : "gemini";
    return { provider, apiKey: byokKey, mode: "byok" };
  }

  const envProvider =
    headerProvider !== "auto"
      ? headerProvider
      : normalizeProvider(process.env.BRIEF2SCOPE_AI_PROVIDER);

  const geminiKey = process.env.GEMINI_API_KEY?.trim() || null;
  const openaiKey = process.env.OPENAI_API_KEY?.trim() || null;
  const anthropicKey = process.env.ANTHROPIC_API_KEY?.trim() || null;

  if (envProvider === "gemini" && geminiKey) {
    return { provider: "gemini", apiKey: geminiKey, mode: "server" };
  }
  if (envProvider === "openai" && openaiKey) {
    return { provider: "openai", apiKey: openaiKey, mode: "server" };
  }
  if (envProvider === "anthropic" && anthropicKey) {
    return { provider: "anthropic", apiKey: anthropicKey, mode: "server" };
  }

  if (envProvider === "auto") {
    if (geminiKey) return { provider: "gemini", apiKey: geminiKey, mode: "server" };
    if (openaiKey) return { provider: "openai", apiKey: openaiKey, mode: "server" };
    if (anthropicKey) return { provider: "anthropic", apiKey: anthropicKey, mode: "server" };
  }

  return { provider: "deterministic", apiKey: null, mode: "deterministic" };
}

export function hasServerAICredentials(): boolean {
  return Boolean(
    process.env.GEMINI_API_KEY?.trim() ||
      process.env.OPENAI_API_KEY?.trim() ||
      process.env.ANTHROPIC_API_KEY?.trim()
  );
}
