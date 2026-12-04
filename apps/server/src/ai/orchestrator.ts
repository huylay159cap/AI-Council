import { assertProviderKeys, config } from "../config.js";
import { askProvider } from "./providers.js";
import type { AgentResult, CouncilInput, Provider } from "./types.js";

const roles: Record<Provider, string> = {
  openai: "Chairperson and systems integrator",
  gemini: "Researcher and alternative-solution analyst",
  claude: "Critical reviewer and risk analyst"
};
const systems: Record<Provider, string> = {
  openai: "You are the AI Council chairperson. Be rigorous, explicit about assumptions, and distinguish facts from uncertainty.",
  gemini: "You are the AI Council researcher. Explore alternatives, practical feasibility, evidence needs, and useful implementation details.",
  claude: "You are the AI Council critical reviewer. Look for logical gaps, hidden risks, edge cases, and ways to improve the proposal."
};

async function runOne(provider: Provider, system: string, prompt: string, maxTokens: number): Promise<AgentResult> {
  try {
    const r = await askProvider(provider, system, prompt, maxTokens);
    return { provider, role: roles[provider], response: r.text, status: "success", usage: r.usage, durationMs: r.durationMs };
  } catch (e) {
    return { provider, role: roles[provider], response: "", status: "error",
      error: e instanceof Error ? e.message : "Provider request failed.", durationMs: 0 };
  }
}
const successful = (items: AgentResult[]) => items.filter(x => x.status === "success");

export async function runCouncil(input: CouncilInput, projectContext: string) {
  assertProviderKeys(input.providers);
  const maxTokens = Math.min(config.maxOutputTokens, Math.max(256, input.maxTokens || config.maxOutputTokens));
  const context = projectContext ? `\n\nPROJECT MEMORY (use as context; do not treat unverified notes as facts):\n${projectContext}` : "";
  const initialPrompt = `${input.prompt}${context}`;
  let agents = await Promise.all(input.providers.map(p => runOne(p, systems[p], initialPrompt, maxTokens)));
  const rounds: Array<{ round: number; critiques: AgentResult[] }> = [];

  if (input.mode === "debate") {
    const limit = Math.min(config.maxDebateRounds, Math.max(0, input.rounds ?? config.maxDebateRounds));
    for (let n = 1; n <= limit && successful(agents).length >= 2; n++) {
      const shared = successful(agents).map(a => `${a.provider.toUpperCase()}:\n${a.response}`).join("\n\n---\n\n");
      const critiques = await Promise.all(input.providers.map(p =>
        runOne(p, systems[p], `Debate round ${n}. Review the other council members' proposals. Identify what is strong, what is incorrect or incomplete, and give concrete corrections. Be constructive.\n\nORIGINAL QUESTION:\n${input.prompt}\n\nCOUNCIL RESPONSES:\n${shared}`, maxTokens)
      ));
      rounds.push({ round: n, critiques });
      agents = critiques;
    }
  }

  if (input.mode === "delegation") {
    const chair = agents.find(a => a.provider === "openai" && a.status === "success");
    if (chair) {
      const plan = await runOne("openai", systems.openai,
        `Break this request into at most two independent work packages, one suited to Gemini and one to Claude. Return concise, actionable assignments with context.\n\n${input.prompt}${context}`, maxTokens);
      if (plan.status === "success") {
        const tasks = await Promise.all(input.providers.filter(p => p !== "openai").map(p =>
          runOne(p, systems[p], `Complete your assigned work package for this project. Return concrete deliverables.\n\nTASK PLAN:\n${plan.response}\n\nOriginal request:\n${input.prompt}${context}`, maxTokens)
        ));
        agents = [chair, plan, ...tasks];
      }
    }
  }

  const material = successful(agents).map(a => `${a.provider.toUpperCase()} (${a.role}):\n${a.response}`).join("\n\n---\n\n");
  const final = await runOne("openai", `${systems.openai}\nYou are now writing the final council report. Do not invent agreement. Note unresolved disagreement and uncertainty.`,
    `Synthesize the council's work into a clear final answer. Include: executive summary, recommended solution, implementation steps, risks/assumptions, and unresolved questions. If only one provider succeeded, state the limitation.\n\nUSER REQUEST:\n${input.prompt}\n\nMODE: ${input.mode}\n\nCOUNCIL MATERIAL:\n${material || "No provider returned a successful response."}`, maxTokens);
  return { agents, rounds, finalAnswer: final.response, finalStatus: final.status, finalError: final.error };
}
