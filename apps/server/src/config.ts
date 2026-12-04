import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}
export const config = {
  port: Number(process.env.PORT || 8080),
  nodeEnv: process.env.NODE_ENV || "development",
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173",
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID || undefined,
  openaiKey: process.env.OPENAI_API_KEY || "",
  openaiModel: process.env.OPENAI_MODEL || "gpt-4.1-mini",
  geminiKey: process.env.GEMINI_API_KEY || "",
  geminiModel: process.env.GEMINI_MODEL || "gemini-2.5-flash",
  anthropicKey: process.env.ANTHROPIC_API_KEY || "",
  claudeModel: process.env.CLAUDE_MODEL || "claude-sonnet-4-5",
  maxDebateRounds: Math.min(3, Math.max(0, Number(process.env.MAX_DEBATE_ROUNDS || 2))),
  maxOutputTokens: Math.min(4000, Math.max(256, Number(process.env.MAX_OUTPUT_TOKENS || 1600)))
};
export function assertProviderKeys(providers: string[]) {
  const missing = providers.filter(p =>
    (p === "openai" && !config.openaiKey) ||
    (p === "gemini" && !config.geminiKey) ||
    (p === "claude" && !config.anthropicKey)
  );
  if (missing.length) throw new Error(`Missing API key(s): ${missing.join(", ")}`);
}
