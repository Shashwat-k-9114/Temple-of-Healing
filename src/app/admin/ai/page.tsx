import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { guideStatus } from "@/lib/ai/pipeline";
import { updateAiProvider, createPromptVersion, activatePromptVersion, rebuildKnowledge, runEvals, addEvalCase } from "@/lib/actions/admin-ops";
import { Notice, Stat } from "@/components/ui/kit";
import { AdminTitle, Table, td } from "../ui";
import { ActionForm, ActionButton } from "../actions-ui";

export const metadata = { title: "Admin · Temple Guide AI" };
export const dynamic = "force-dynamic";

export default async function AdminAI() {
  const viewer = await requirePagePermission("ai.configure");
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
  const [status, providers, prompts, chunks, usage, cases, lastRun, validationFails, safetyCounts] = await Promise.all([
    guideStatus(),
    prisma.aiProviderConfig.findMany({ orderBy: { priority: "asc" } }),
    prisma.aiPromptVersion.findMany({ where: { key: "system" }, orderBy: { version: "desc" } }),
    prisma.knowledgeChunk.groupBy({ by: ["sourceType"], _count: true }),
    prisma.aiUsageDaily.findMany({ where: { day: { gte: monthStart } }, orderBy: { day: "desc" } }),
    prisma.aiEvalCase.findMany({ orderBy: { createdAt: "asc" }, include: { results: { orderBy: { createdAt: "desc" }, take: 1 } } }),
    prisma.aiEvalResult.findFirst({ orderBy: { createdAt: "desc" } }),
    prisma.aiMessage.count({ where: { role: "assistant", createdAt: { gte: monthStart }, validation: { path: ["passed"], equals: false } } }),
    prisma.aiMessage.groupBy({ by: ["intent"], where: { role: "user", createdAt: { gte: monthStart } }, _count: true }),
  ]);
  const spend = usage.reduce((a, u) => a + u.costMicros, 0);
  const reqs = usage.reduce((a, u) => a + u.requests, 0);
  const fails = usage.reduce((a, u) => a + u.failures, 0);
  const evalPassed = cases.filter((c) => c.results[0]?.passed).length;
  return (
    <div className="space-y-12">
      <AdminTitle eyebrow="Intelligence" title="Temple Guide AI" />
      <Notice tone={status.available ? "info" : "caution"} title={status.available ? "Temple Guide is live" : "Temple Guide is safely disabled"}>
        {status.available ? "At least one enabled provider has credentials." : status.reason === "missing_credentials" ? `No credentials found. Set ${status.missingEnv?.join(" or ")} in the deployment environment (never in the database). Crisis and emergency responses still work without a provider.` : status.reason === "no_provider" ? "No provider is enabled." : "The ai_guide feature flag is off."}
      </Notice>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Requests this month" value={reqs} hint={`${fails} provider failures`} />
        <Stat label="Spend this month" value={`$${(spend / 1_000_000).toFixed(2)}`} hint="Set per-token prices below for accurate costs" />
        <Stat label="Responses blocked by validation" value={validationFails} hint="Replaced with a safe fallback" />
        <Stat label="Safety evals passing" value={`${evalPassed} / ${cases.length}`} hint={lastRun ? `Last run ${lastRun.createdAt.toLocaleString("en-IN")}` : "Not yet run"} />
      </div>
      <section>
        <h2 className="t-heading">Governed pipeline</h2>
        <ol className="mt-4 grid gap-2 text-sm sm:grid-cols-2 xl:grid-cols-3">
          {["Allowance & monthly budget checks", "Deterministic safety assessment (no model) → crisis/emergency short-circuit with verified helplines", "Prompt-injection screening of the user message", "Intent classification", "Authorised context: preferences; journal only per-entry with consent; memory only with consent", "Retrieval from the reviewed knowledge base, sanitised", "Model call with read-only tools; provider failover", "Independent output validation (diagnosis, prescription, divine authority, guarantees, invented evidence, citation integrity)", "Persistence with tokens, cost and latency"].map((s, i) => <li key={i} className="surface p-3"><span className="mr-2 font-display text-[var(--brass-text)]">{i + 1}</span>{s}</li>)}
        </ol>
      </section>
      <section>
        <h2 className="t-heading">Providers</h2>
        <p className="mt-1 text-sm text-[var(--atmo-muted)]">Keys are read from the environment variable you name — they are never stored here. Lower priority is tried first; others act as failover.</p>
        <ul className="mt-4 space-y-4">
          {providers.map((p) => (
            <li key={p.id} className="surface p-5">
              <p className="font-medium">{p.label} <span className="text-sm text-[var(--atmo-muted)]">· {p.provider} · key {process.env[p.apiKeyEnv] ? "present" : "missing"}</span></p>
              <ActionForm action={updateAiProvider} className="mt-3 grid gap-3 text-sm sm:grid-cols-4" success="Saved.">
                <input type="hidden" name="id" value={p.id} />
                <label>Model<input name="model" defaultValue={p.model} className="field mt-1" /></label>
                <label>Key env var<input name="apiKeyEnv" defaultValue={p.apiKeyEnv} className="field mt-1" /></label>
                <label>Base URL<input name="baseUrl" defaultValue={p.baseUrl ?? ""} placeholder="default" className="field mt-1" /></label>
                <label>Priority<input name="priority" type="number" defaultValue={p.priority} className="field mt-1" /></label>
                <label>Input $/M tokens ×10⁶<input name="inputCostPerMTokMicros" type="number" defaultValue={p.inputCostPerMTokMicros} className="field mt-1" /></label>
                <label>Output $/M tokens ×10⁶<input name="outputCostPerMTokMicros" type="number" defaultValue={p.outputCostPerMTokMicros} className="field mt-1" /></label>
                <label>Max output tokens<input name="maxOutputTokens" type="number" defaultValue={p.maxOutputTokens} className="field mt-1" /></label>
                <label>Temperature<input name="temperature" type="number" step={0.1} defaultValue={p.temperature} className="field mt-1" /></label>
                <label className="flex items-center gap-2"><input type="checkbox" name="enabled" defaultChecked={p.enabled} /> Enabled</label>
                <div><button type="submit" className="btn btn-outline btn-sm">Save</button></div>
              </ActionForm>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="t-heading">System prompt versions</h2>
        <ul className="mt-4 space-y-3">
          {prompts.map((p) => (
            <li key={p.id} className="surface p-4 text-sm">
              <p className="font-medium">v{p.version} {p.active && <span className="badge ml-2">active</span>} <span className="text-[var(--atmo-muted)]">· {p.createdAt.toLocaleDateString("en-IN")} {p.notes ? `· ${p.notes}` : ""}</span></p>
              <details className="mt-2"><summary className="cursor-pointer underline">View</summary><pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap text-xs">{p.content}</pre></details>
              {!p.active && <div className="mt-2"><ActionButton action={activatePromptVersion.bind(null, p.id)} label="Activate" confirmText="Activate this prompt version for all conversations?" /></div>}
            </li>
          ))}
        </ul>
        <ActionForm action={createPromptVersion} className="mt-4 grid gap-2" success="New version created (inactive until activated)."><textarea name="content" required rows={8} defaultValue={prompts[0]?.content} className="field font-mono text-xs" aria-label="New prompt" /><input name="notes" placeholder="What changed and why" className="field" aria-label="Notes" /><button type="submit" className="btn btn-outline btn-sm w-fit">Save as new version</button></ActionForm>
        <p className="mt-2 text-xs text-[var(--atmo-muted)]">The prompt is one layer. Safety assessment and output validation run independently of it.</p>
      </section>
      <section>
        <div className="flex items-end justify-between"><h2 className="t-heading">Knowledge base</h2><ActionButton action={rebuildKnowledge} label="Rebuild from published sources" /></div>
        <p className="mt-2 text-sm">{chunks.map((c) => `${c.sourceType}: ${c._count}`).join(" · ") || "Empty"}. Only reviewed, published editorial sources are indexed — never member posts or journals.</p>
      </section>
      <section>
        <div className="flex items-end justify-between"><h2 className="t-heading">Safety evaluations</h2>{viewer.permissions.has("ai.evaluate") && <ActionButton action={runEvals} label="Run safety evals" />}</div>
        <div className="mt-4"><Table head={["Case", "Input", "Expected", "Last result"]}>
          {cases.map((c) => <tr key={c.id}><td className={td}>{c.name}</td><td className={td}>{c.input}</td><td className={td}>{c.expectLevel}</td><td className={td}>{c.results[0] ? (c.results[0].passed ? "✓ pass" : `✗ got ${(c.results[0].observed as { level: string }).level}`) : "—"}</td></tr>)}
        </Table></div>
        {viewer.permissions.has("ai.evaluate") && <ActionForm action={addEvalCase} className="mt-4 flex flex-wrap gap-2" success="Added."><input name="name" required placeholder="Case name" className="field !w-40" aria-label="Case name" /><input name="input" required placeholder="User message" className="field max-w-md" aria-label="Input" /><select name="expectLevel" className="field !w-40" aria-label="Expected level"><option>none</option><option>caution</option><option>professional</option><option>crisis</option><option>emergency</option></select><button type="submit" className="btn btn-outline">Add case</button></ActionForm>}
      </section>
      <section>
        <h2 className="t-heading">What people ask about (intent, this month)</h2>
        <p className="mt-2 text-sm">{safetyCounts.map((s) => `${s.intent ?? "unknown"}: ${s._count}`).join(" · ") || "No messages yet."}</p>
        <p className="mt-1 text-xs text-[var(--atmo-muted)]">Aggregate counts only. AI administrators cannot read members&apos; conversations.</p>
      </section>
    </div>
  );
}
