export type Provider = "openai" | "gemini" | "claude";
export type Mode = "collaborative" | "debate" | "delegation";
export type AgentResult = {
  provider: Provider; role: string; response: string;
  status: "success" | "error"; error?: string;
  usage?: { inputTokens?: number; outputTokens?: number };
  durationMs: number;
};
export type CouncilInput = {
  prompt: string; mode: Mode; providers: Provider[];
  projectId?: string; conversationId?: string;
  rounds?: number; maxTokens?: number;
};
