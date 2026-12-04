import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import { config } from "../config.js";
import type { Provider } from "./types.js";

const openai = config.openaiKey ? new OpenAI({ apiKey: config.openaiKey }) : null;
const anthropic = config.anthropicKey ? new Anthropic({ apiKey: config.anthropicKey }) : null;
const gemini = config.geminiKey ? new GoogleGenAI({ apiKey: config.geminiKey }) : null;

export async function askProvider(provider: Provider, system: string, prompt: string, maxTokens = config.maxOutputTokens) {
  const started = Date.now();
  if (provider === "openai") {
    if (!openai) throw new Error("OPENAI_API_KEY is not configured.");
    const r = await openai.chat.completions.create({
      model: config.openaiModel, max_tokens: maxTokens,
      messages: [{ role: "system", content: system }, { role: "user", content: prompt }]
    });
    return { text: r.choices[0]?.message?.content || "", usage: {
      inputTokens: r.usage?.prompt_tokens, outputTokens: r.usage?.completion_tokens
    }, durationMs: Date.now() - started };
  }
  if (provider === "gemini") {
    if (!gemini) throw new Error("GEMINI_API_KEY is not configured.");
    const r = await gemini.models.generateContent({
      model: config.geminiModel, contents: `${system}\n\nUSER REQUEST:\n${prompt}`,
      config: { maxOutputTokens: maxTokens }
    });
    return { text: r.text || "", usage: {
      inputTokens: r.usageMetadata?.promptTokenCount,
      outputTokens: r.usageMetadata?.candidatesTokenCount
    }, durationMs: Date.now() - started };
  }
  if (!anthropic) throw new Error("ANTHROPIC_API_KEY is not configured.");
  const r = await anthropic.messages.create({
    model: config.claudeModel, max_tokens: maxTokens,
    system, messages: [{ role: "user", content: prompt }]
  });
  const text = r.content.filter(c => c.type === "text").map(c => c.text).join("\n");
  return { text, usage: {
    inputTokens: r.usage.input_tokens, outputTokens: r.usage.output_tokens
  }, durationMs: Date.now() - started };
}
