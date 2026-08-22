"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export interface JournalTechniqueOption {
  id: string;
  name: string;
}

export interface JournalEntryFormValues {
  entryDate: string;
  setting?: string | null;
  intention?: string | null;
  beforeFeeling?: string | null;
  afterFeeling?: string | null;
  outcome?: string | null;
  notes?: string | null;
  techniqueIds: string[];
}

interface FieldState {
  entryDate: string;
  setting: string;
  intention: string;
  beforeFeeling: string;
  afterFeeling: string;
  outcome: string;
  notes: string;
}

export function JournalEntryForm({
  action,
  techniqueOptions,
  initialValues,
  submitLabel,
  mediaUploadEnabled = true,
}: {
  action: (formData: FormData) => void | Promise<void>;
  techniqueOptions: JournalTechniqueOption[];
  initialValues?: JournalEntryFormValues;
  submitLabel: string;
  /** False when this deployment has no durable media storage configured — see src/lib/storage/media.ts. */
  mediaUploadEnabled?: boolean;
}) {
  const today = new Date().toISOString().slice(0, 10);

  const [selected, setSelected] = useState<string[]>(initialValues?.techniqueIds ?? []);
  const [fields, setFields] = useState<FieldState>({
    entryDate: initialValues?.entryDate?.slice(0, 10) ?? today,
    setting: initialValues?.setting ?? "",
    intention: initialValues?.intention ?? "",
    beforeFeeling: initialValues?.beforeFeeling ?? "",
    afterFeeling: initialValues?.afterFeeling ?? "",
    outcome: initialValues?.outcome ?? "",
    notes: initialValues?.notes ?? "",
  });
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function setField<K extends keyof FieldState>(key: K, value: string) {
    setFields((prev) => ({ ...prev, [key]: value }));
  }

  // Fields are controlled (React state), not read from the DOM at submit
  // time: this form is edited in place (no navigation on save), and reading
  // live input values via `new FormData(formElement)` at submit time proved
  // unreliable across a save-then-revalidate cycle. Building FormData from
  // state we already hold sidesteps that entirely.
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData();
    formData.set("entryDate", fields.entryDate);
    formData.set("setting", fields.setting);
    formData.set("intention", fields.intention);
    formData.set("beforeFeeling", fields.beforeFeeling);
    formData.set("afterFeeling", fields.afterFeeling);
    formData.set("outcome", fields.outcome);
    formData.set("notes", fields.notes);
    for (const id of selected) formData.append("techniqueIds", id);
    const file = fileInputRef.current?.files?.[0];
    if (file) formData.set("voiceNote", file);

    startTransition(async () => {
      await action(formData);
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label htmlFor="entryDate" className="block text-sm font-medium text-ink-700">
          Date
        </label>
        <input
          id="entryDate"
          type="date"
          required
          value={fields.entryDate}
          onChange={(e) => setField("entryDate", e.target.value)}
          className="mt-1 rounded-md border border-[var(--color-line)] bg-parchment-50 px-3 py-2 text-sm"
        />
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-ink-700">Techniques this entry relates to</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {techniqueOptions.map((t) => (
            <label key={t.id} className="flex items-center gap-2 rounded-md border border-[var(--color-line)] px-3 py-2 text-sm">
              <input type="checkbox" checked={selected.includes(t.id)} onChange={() => toggle(t.id)} />
              {t.name}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="setting" className="block text-sm font-medium text-ink-700">
          Setting
        </label>
        <input
          id="setting"
          type="text"
          value={fields.setting}
          onChange={(e) => setField("setting", e.target.value)}
          placeholder="e.g. at home, at a clinic, outdoors"
          className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-parchment-50 px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label htmlFor="intention" className="block text-sm font-medium text-ink-700">
          Intention
        </label>
        <textarea
          id="intention"
          rows={2}
          value={fields.intention}
          onChange={(e) => setField("intention", e.target.value)}
          placeholder="What were you hoping for from this session?"
          className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-parchment-50 px-3 py-2 text-sm"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="beforeFeeling" className="block text-sm font-medium text-ink-700">
            Before
          </label>
          <textarea
            id="beforeFeeling"
            rows={3}
            value={fields.beforeFeeling}
            onChange={(e) => setField("beforeFeeling", e.target.value)}
            className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-parchment-50 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="afterFeeling" className="block text-sm font-medium text-ink-700">
            After
          </label>
          <textarea
            id="afterFeeling"
            rows={3}
            value={fields.afterFeeling}
            onChange={(e) => setField("afterFeeling", e.target.value)}
            className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-parchment-50 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label htmlFor="outcome" className="block text-sm font-medium text-ink-700">
          Outcome
        </label>
        <textarea
          id="outcome"
          rows={2}
          value={fields.outcome}
          onChange={(e) => setField("outcome", e.target.value)}
          className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-parchment-50 px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label htmlFor="notes" className="block text-sm font-medium text-ink-700">
          Notes
        </label>
        <textarea
          id="notes"
          rows={4}
          value={fields.notes}
          onChange={(e) => setField("notes", e.target.value)}
          className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-parchment-50 px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label htmlFor="voiceNote" className="block text-sm font-medium text-ink-700">
          Voice attachment (optional)
        </label>
        {mediaUploadEnabled ? (
          <input id="voiceNote" ref={fileInputRef} type="file" accept="audio/*" className="mt-1 text-sm text-ink-500" />
        ) : (
          <p className="mt-1 text-sm text-ink-400">Voice attachments are temporarily unavailable on this deployment.</p>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-brass-500 px-6 py-3 text-sm font-semibold uppercase tracking-wide text-parchment-50 hover:bg-brass-600 disabled:opacity-60"
      >
        {isPending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
