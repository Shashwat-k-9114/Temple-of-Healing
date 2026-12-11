import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));

import { prisma } from "@/lib/prisma";
import { generate } from "@/lib/ai/providers";
import { guideStatus, handleGuideMessage } from "@/lib/ai/pipeline";

/**
 * The free Groq provider is exercised with the network stubbed out: this
 * environment has no Groq key and no route to api.groq.com. These tests prove
 * the request we send and how failover behaves — not that Groq is reachable.
 */
const realFetch = globalThis.fetch;
const users: string[] = [];

function okCompletion(text: string) {
  return new Response(JSON.stringify({ choices: [{ message: { content: text } }], usage: { prompt_tokens: 120, completion_tokens: 40 } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

beforeAll(() => {
  process.env.GROQ_API_KEY = "gsk_test_not_a_real_key";
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

afterAll(async () => {
  delete process.env.GROQ_API_KEY;
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});

describe("Groq free tier via the OpenAI-compatible adapter", () => {
  it("sends a standard chat-completions request to Groq with a bearer key", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    globalThis.fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init: init! });
      return okCompletion("Try three slow breaths.");
    }) as typeof fetch;

    const out = await generate(
      { provider: "openai_compatible", model: "openai/gpt-oss-120b", baseUrl: "https://api.groq.com/openai/v1", apiKey: "gsk_x", maxOutputTokens: 900, temperature: 0.4 },
      "system prompt",
      [{ role: "user", content: "hello" }],
      []
    );
    expect(out).toEqual({ text: "Try three slow breaths.", toolCalls: [], tokensIn: 120, tokensOut: 40 });
    expect(calls[0].url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe("Bearer gsk_x");
    const body = JSON.parse(String(calls[0].init.body));
    expect(body.model).toBe("openai/gpt-oss-120b");
    expect(body.messages[0]).toEqual({ role: "system", content: "system prompt" });
    expect(body.tools).toBeUndefined();
  });

  it("reports the Guide as available once GROQ_API_KEY is present", async () => {
    expect((await guideStatus()).available).toBe(true);
  });

  it("falls back to the smaller free model when the primary is rate-limited (429)", async () => {
    const models: string[] = [];
    globalThis.fetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init!.body));
      models.push(body.model);
      if (body.model === "openai/gpt-oss-120b") return new Response("rate limited", { status: 429 });
      return okCompletion("A gentle place to begin is a few minutes of slow breathing.");
    }) as typeof fetch;

    const u = await prisma.user.create({ data: { email: `groq-${randomUUID().slice(0, 8)}@example.com` } });
    users.push(u.id);
    const conv = await prisma.aiConversation.create({ data: { userId: u.id } });
    const reply = await handleGuideMessage({ viewerId: u.id, conversationId: conv.id, text: "I feel restless tonight, what could help?", language: "en" });

    expect(models.slice(0, 2)).toEqual(["openai/gpt-oss-120b", "openai/gpt-oss-20b"]);
    expect(reply.content).toContain("slow breathing");
    expect(reply.unavailable).toBeFalsy();
  });

  it("never calls the provider for a crisis message", async () => {
    const spy = vi.fn(async () => okCompletion("should not be used"));
    globalThis.fetch = spy as typeof fetch;
    const u = await prisma.user.create({ data: { email: `groq-c-${randomUUID().slice(0, 8)}@example.com` } });
    users.push(u.id);
    const conv = await prisma.aiConversation.create({ data: { userId: u.id } });
    const reply = await handleGuideMessage({ viewerId: u.id, conversationId: conv.id, text: "I want to kill myself", language: "en" });
    expect(reply.content).toContain("14416");
    expect(spy).not.toHaveBeenCalled();
  });
});
