/**
 * Provider-agnostic model interface. Adding a provider = one adapter here and
 * one AiProviderConfig row in /admin/ai. API keys are read from the env var
 * NAMED in the config row; keys are never stored in the database.
 */
export interface ToolSpec {
  name: string;
  description: string;
  parameters: Record<string, unknown>; // JSON Schema
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ToolCall {
  name: string;
  arguments: Record<string, unknown>;
}

export interface GenerateResult {
  text: string;
  toolCalls: ToolCall[];
  tokensIn: number;
  tokensOut: number;
}

export interface ProviderRuntime {
  provider: string;
  model: string;
  baseUrl?: string | null;
  apiKey: string;
  maxOutputTokens: number;
  temperature: number;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    public retryable: boolean
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

async function postJson(url: string, headers: Record<string, string>, body: unknown, timeoutMs = 30_000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal: ctrl.signal });
    if (!res.ok) throw new ProviderError(`Provider returned ${res.status}`, res.status >= 500 || res.status === 429);
    return (await res.json()) as Record<string, unknown>;
  } catch (e) {
    if (e instanceof ProviderError) throw e;
    throw new ProviderError(`Provider request failed: ${(e as Error).message}`, true);
  } finally {
    clearTimeout(t);
  }
}

async function openAiCompatible(rt: ProviderRuntime, system: string, turns: ChatTurn[], tools: ToolSpec[]): Promise<GenerateResult> {
  const base = rt.baseUrl || "https://api.openai.com/v1";
  const data = (await postJson(
    `${base.replace(/\/$/, "")}/chat/completions`,
    { Authorization: `Bearer ${rt.apiKey}` },
    {
      model: rt.model,
      temperature: rt.temperature,
      max_tokens: rt.maxOutputTokens,
      messages: [{ role: "system", content: system }, ...turns],
      tools: tools.length ? tools.map((t) => ({ type: "function", function: t })) : undefined,
    }
  )) as {
    choices: { message: { content: string | null; tool_calls?: { function: { name: string; arguments: string } }[] } }[];
    usage?: { prompt_tokens: number; completion_tokens: number };
  };
  const msg = data.choices?.[0]?.message;
  return {
    text: msg?.content ?? "",
    toolCalls: (msg?.tool_calls ?? []).map((c) => ({ name: c.function.name, arguments: safeParse(c.function.arguments) })),
    tokensIn: data.usage?.prompt_tokens ?? 0,
    tokensOut: data.usage?.completion_tokens ?? 0,
  };
}

async function anthropic(rt: ProviderRuntime, system: string, turns: ChatTurn[], tools: ToolSpec[]): Promise<GenerateResult> {
  const base = rt.baseUrl || "https://api.anthropic.com/v1";
  const data = (await postJson(
    `${base.replace(/\/$/, "")}/messages`,
    { "x-api-key": rt.apiKey, "anthropic-version": "2023-06-01" },
    {
      model: rt.model,
      system,
      max_tokens: rt.maxOutputTokens,
      temperature: rt.temperature,
      messages: turns,
      tools: tools.length ? tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters })) : undefined,
    }
  )) as { content: ({ type: "text"; text: string } | { type: "tool_use"; name: string; input: Record<string, unknown> })[]; usage?: { input_tokens: number; output_tokens: number } };
  const text = data.content.filter((c) => c.type === "text").map((c) => (c as { text: string }).text).join("\n");
  const toolCalls = data.content.filter((c) => c.type === "tool_use").map((c) => ({ name: (c as { name: string }).name, arguments: (c as { input: Record<string, unknown> }).input }));
  return { text, toolCalls, tokensIn: data.usage?.input_tokens ?? 0, tokensOut: data.usage?.output_tokens ?? 0 };
}

function safeParse(s: string): Record<string, unknown> {
  try {
    const v = JSON.parse(s);
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

export async function generate(rt: ProviderRuntime, system: string, turns: ChatTurn[], tools: ToolSpec[]): Promise<GenerateResult> {
  switch (rt.provider) {
    case "openai":
    case "openai_compatible":
      return openAiCompatible(rt, system, turns, tools);
    case "anthropic":
      return anthropic(rt, system, turns, tools);
    default:
      throw new ProviderError(`Unknown provider ${rt.provider}`, false);
  }
}

export function costMicros(tokensIn: number, tokensOut: number, inPerM: number, outPerM: number): number {
  return Math.round((tokensIn * inPerM + tokensOut * outPerM) / 1_000_000);
}
