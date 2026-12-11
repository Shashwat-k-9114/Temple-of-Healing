"use client";

import { useState, useTransition } from "react";
import { setJournalAiAccess, deleteAllJournalEntries } from "@/lib/actions/journal";
import { setAiMemory, addAiMemory, deleteAiMemory, deleteAllConversations } from "@/lib/actions/settings";

function Toggle({ label, description, checked, onChange, pending }: { label: string; description: string; checked: boolean; onChange: (v: boolean) => void; pending: boolean }) {
  return (
    <div className="flex items-start justify-between gap-6 py-5">
      <div>
        <p className="font-medium">{label}</p>
        <p className="mt-1 text-sm text-[var(--atmo-muted)]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={pending}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? "bg-[var(--forest)]" : "bg-[var(--line-strong)]"}`}
      >
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-[var(--ivory-50)] shadow transition-all ${checked ? "left-6" : "left-1"}`} />
      </button>
    </div>
  );
}

export function PrivacyControls({ journalAccess, memoryOn, memories, sharedCount, conversationCount }: { journalAccess: boolean; memoryOn: boolean; memories: { id: string; content: string }[]; sharedCount: number; conversationCount: number }) {
  const [pending, start] = useTransition();
  const [ja, setJa] = useState(journalAccess);
  const [mem, setMem] = useState(memoryOn);
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      setError(null);
      try {
        await fn();
      } catch (e) {
        if ((e as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) throw e;
        setError((e as Error).message);
      }
    });

  return (
    <div>
      <section className="divide-y hairline border-y hairline">
        <Toggle
          label="Let Temple Guide read entries I choose to share"
          description={`Off by default. Even when on, the Guide can only read entries you individually mark as shared (${sharedCount} now). Turning this off un-shares every entry at once.`}
          checked={ja}
          pending={pending}
          onChange={(v) => {
            setJa(v);
            run(() => setJournalAiAccess(v));
          }}
        />
        <Toggle
          label="Guide memory"
          description="Let the Guide keep short notes you write yourself (for example, “I practise in the evening”). Turning this off deletes all notes."
          checked={mem}
          pending={pending}
          onChange={(v) => {
            setMem(v);
            run(() => setAiMemory(v));
          }}
        />
      </section>

      {mem && (
        <section className="mt-6">
          <h3 className="label">Notes the Guide may remember</h3>
          <ul className="space-y-2">
            {memories.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border hairline px-4 py-2 text-sm">
                {m.content}
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => run(() => deleteAiMemory(m.id))}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <form action={(fd) => run(() => addAiMemory(fd))} className="mt-3 flex gap-2">
            <label htmlFor="mem" className="sr-only">
              New note
            </label>
            <input id="mem" name="content" maxLength={300} className="field" placeholder="e.g. I prefer short evening practices" />
            <button type="submit" className="btn btn-outline">
              Add
            </button>
          </form>
        </section>
      )}

      <section className="mt-12">
        <h2 className="t-heading">Your data</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <a href="/api/journal/export" className="btn btn-outline">
            Export my wellbeing data (JSON)
          </a>
          <button
            type="button"
            className="btn btn-outline"
            disabled={pending || conversationCount === 0}
            onClick={() => confirm("Delete all Temple Guide conversations? This cannot be undone.") && run(deleteAllConversations)}
          >
            Delete all Guide conversations ({conversationCount})
          </button>
          <button type="button" className="btn btn-danger" disabled={pending} onClick={() => confirm("Delete every journal entry, attachment and collection? This cannot be undone.") && run(deleteAllJournalEntries)}>
            Delete my entire journal
          </button>
        </div>
      </section>
      {error && (
        <p role="alert" className="mt-4 text-sm text-[var(--danger)]">
          {error}
        </p>
      )}
    </div>
  );
}
