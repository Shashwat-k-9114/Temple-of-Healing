"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { VoiceRecorder } from "@/components/voice-recorder";

export interface JournalTechniqueOption {
  id: string;
  name: string;
}

export type JournalKindValue = "EXPERIENCE" | "REFLECTION" | "GRATITUDE" | "FREE";

export interface JournalEntryFormValues {
  entryDate: string;
  kind?: JournalKindValue;
  title?: string | null;
  body?: string | null;
  mood?: number | null;
  tags?: string[];
  aiAccessible?: boolean;
  collectionName?: string | null;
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
  title: string;
  body: string;
  tags: string;
  collectionName: string;
  setting: string;
  intention: string;
  beforeFeeling: string;
  afterFeeling: string;
  outcome: string;
  notes: string;
}

const KINDS: { value: JournalKindValue; label: string; hint: string }[] = [
  { value: "REFLECTION", label: "Reflection", hint: "Think something through" },
  { value: "GRATITUDE", label: "Gratitude", hint: "Notice what went well" },
  { value: "EXPERIENCE", label: "Practice log", hint: "Record a session or technique" },
  { value: "FREE", label: "Free writing", hint: "Anything at all" },
];

const MOODS = ["Heavy", "Low", "Steady", "Light", "Bright"];

export function JournalEntryForm({
  action,
  techniqueOptions,
  initialValues,
  submitLabel,
  mediaUploadEnabled = true,
  prompt,
  guideAccessEnabled = false,
}: {
  action: (formData: FormData) => void | Promise<void>;
  techniqueOptions: JournalTechniqueOption[];
  initialValues?: JournalEntryFormValues;
  submitLabel: string;
  mediaUploadEnabled?: boolean;
  prompt?: string;
  /** Whether the person has turned on Temple Guide journal access in their privacy settings. */
  guideAccessEnabled?: boolean;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [kind, setKind] = useState<JournalKindValue>(initialValues?.kind ?? "EXPERIENCE");
  const [selected, setSelected] = useState<string[]>(initialValues?.techniqueIds ?? []);
  const [mood, setMood] = useState<number | null>(initialValues?.mood ?? null);
  const [aiAccessible, setAiAccessible] = useState(Boolean(initialValues?.aiAccessible));
  const [techFilter, setTechFilter] = useState("");
  const [fields, setFields] = useState<FieldState>({
    entryDate: initialValues?.entryDate?.slice(0, 10) ?? today,
    title: initialValues?.title ?? "",
    body: initialValues?.body ?? "",
    tags: (initialValues?.tags ?? []).join(", "),
    collectionName: initialValues?.collectionName ?? "",
    setting: initialValues?.setting ?? "",
    intention: initialValues?.intention ?? "",
    beforeFeeling: initialValues?.beforeFeeling ?? "",
    afterFeeling: initialValues?.afterFeeling ?? "",
    outcome: initialValues?.outcome ?? "",
    notes: initialValues?.notes ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recorded = useRef<File | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const visibleTechniques = useMemo(() => {
    const f = techFilter.trim().toLowerCase();
    const list = f ? techniqueOptions.filter((t) => t.name.toLowerCase().includes(f)) : techniqueOptions;
    // Keep selected ones visible even when filtered out.
    return [...techniqueOptions.filter((t) => selected.includes(t.id) && !list.includes(t)), ...list];
  }, [techFilter, techniqueOptions, selected]);

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }
  function setField<K extends keyof FieldState>(key: K, value: string) {
    setSaved(false);
    setFields((prev) => ({ ...prev, [key]: value }));
  }

  function wrap(before: string, after = before) {
    const el = bodyRef.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b, value } = el;
    const next = value.slice(0, a) + before + value.slice(a, b) + after + value.slice(b);
    setField("body", next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + before.length, b + before.length);
    });
  }
  function prefixLine(prefix: string) {
    const el = bodyRef.current;
    if (!el) return;
    const { selectionStart: a, value } = el;
    const lineStart = value.lastIndexOf("\n", a - 1) + 1;
    setField("body", value.slice(0, lineStart) + prefix + value.slice(lineStart));
    requestAnimationFrame(() => el.focus());
  }

  // Fields are controlled (React state), not read from the DOM at submit time:
  // this form is edited in place and reading live inputs after a
  // save-then-revalidate cycle proved unreliable.
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData();
    formData.set("kind", kind);
    for (const [k, v] of Object.entries(fields)) formData.set(k, v);
    if (mood) formData.set("mood", String(mood));
    formData.set("aiAccessible", aiAccessible ? "true" : "false");
    for (const id of selected) formData.append("techniqueIds", id);
    const file = recorded.current ?? fileInputRef.current?.files?.[0];
    if (file) formData.set("voiceNote", file);
    setError(null);
    startTransition(async () => {
      try {
        await action(formData);
        setSaved(true);
        router.refresh();
      } catch (err) {
        if ((err as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw err;
        setError("We couldn't save this entry. Nothing was lost — please try again.");
      }
    });
  }

  const isExperience = kind === "EXPERIENCE";

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <fieldset>
        <legend className="label">Kind of entry</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              aria-pressed={kind === k.value}
              onClick={() => setKind(k.value)}
              className={`rounded-[var(--radius-md)] border px-3 py-3 text-left transition-colors ${kind === k.value ? "border-[var(--forest)] bg-[var(--forest)] text-[var(--ivory-50)]" : "hairline hover:border-[var(--atmo-accent)]"}`}
            >
              <span className="block text-sm font-semibold">{k.label}</span>
              <span className="mt-0.5 block text-xs opacity-75">{k.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-[12rem_1fr]">
        <div>
          <label htmlFor="entryDate" className="label">
            Date
          </label>
          <input id="entryDate" type="date" required value={fields.entryDate} onChange={(e) => setField("entryDate", e.target.value)} className="field" />
        </div>
        <fieldset>
          <legend className="label">Mood (optional)</legend>
          <div className="flex gap-1.5" role="radiogroup" aria-label="Mood">
            {MOODS.map((m, i) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mood === i + 1}
                onClick={() => setMood(mood === i + 1 ? null : i + 1)}
                className={`h-11 flex-1 rounded-full border text-xs transition-colors ${mood === i + 1 ? "border-[var(--forest)] bg-[var(--forest)] text-[var(--ivory-50)]" : "hairline hover:border-[var(--atmo-accent)]"}`}
              >
                {m}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      {!isExperience && (
        <div className="space-y-4">
          {prompt && (
            <p className="rounded-[var(--radius-md)] border hairline px-4 py-3 font-display text-lg italic">
              <span className="sr-only">Prompt: </span>“{prompt}”
            </p>
          )}
          <div>
            <label htmlFor="title" className="label">
              Title (optional)
            </label>
            <input id="title" type="text" value={fields.title} onChange={(e) => setField("title", e.target.value)} className="field" maxLength={200} />
          </div>
          <div>
            <label htmlFor="body" className="label">
              {kind === "GRATITUDE" ? "What are you grateful for?" : "Write"}
            </label>
            <div className="flex flex-wrap gap-1 rounded-t-[var(--radius-md)] border border-b-0 border-[var(--line-strong)] px-2 py-1.5" role="toolbar" aria-label="Formatting">
              <button type="button" className="btn btn-quiet btn-sm !min-h-8 font-bold" onClick={() => wrap("**")} aria-label="Bold">
                B
              </button>
              <button type="button" className="btn btn-quiet btn-sm !min-h-8 italic" onClick={() => wrap("*")} aria-label="Italic">
                I
              </button>
              <button type="button" className="btn btn-quiet btn-sm !min-h-8" onClick={() => prefixLine("## ")} aria-label="Heading">
                H
              </button>
              <button type="button" className="btn btn-quiet btn-sm !min-h-8" onClick={() => prefixLine("- ")} aria-label="Bulleted list">
                • List
              </button>
              <button type="button" className="btn btn-quiet btn-sm !min-h-8" onClick={() => prefixLine("1. ")} aria-label="Numbered list">
                1. List
              </button>
            </div>
            <textarea
              id="body"
              ref={bodyRef}
              rows={12}
              value={fields.body}
              onChange={(e) => setField("body", e.target.value)}
              className="field !rounded-t-none font-display text-[1.1rem] leading-relaxed"
              placeholder={kind === "GRATITUDE" ? "Three good things, however small…" : "Begin anywhere."}
              maxLength={20000}
            />
          </div>
        </div>
      )}

      {isExperience && (
        <div className="space-y-5">
          <fieldset>
            <legend className="label">Techniques this entry relates to</legend>
            <input type="search" value={techFilter} onChange={(e) => setTechFilter(e.target.value)} placeholder="Filter techniques…" className="field mb-2 max-w-xs" aria-label="Filter techniques" />
            <div className="grid max-h-64 grid-cols-1 gap-1.5 overflow-y-auto rounded-[var(--radius-md)] border hairline p-2 sm:grid-cols-2">
              {visibleTechniques.map((t) => (
                <label key={t.id} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-[color-mix(in_oklab,var(--atmo-ink)_5%,transparent)]">
                  <input type="checkbox" className="h-4 w-4 accent-[var(--forest)]" checked={selected.includes(t.id)} onChange={() => toggle(t.id)} />
                  {t.name}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="setting" className="label">
              Setting
            </label>
            <input id="setting" type="text" value={fields.setting} onChange={(e) => setField("setting", e.target.value)} placeholder="e.g. at home, at a clinic, outdoors" className="field" />
          </div>
          <div>
            <label htmlFor="intention" className="label">
              Intention
            </label>
            <textarea id="intention" rows={2} value={fields.intention} onChange={(e) => setField("intention", e.target.value)} placeholder="What were you hoping for from this session?" className="field !min-h-0" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="beforeFeeling" className="label">
                Before
              </label>
              <textarea id="beforeFeeling" rows={3} value={fields.beforeFeeling} onChange={(e) => setField("beforeFeeling", e.target.value)} className="field !min-h-0" />
            </div>
            <div>
              <label htmlFor="afterFeeling" className="label">
                After
              </label>
              <textarea id="afterFeeling" rows={3} value={fields.afterFeeling} onChange={(e) => setField("afterFeeling", e.target.value)} className="field !min-h-0" />
            </div>
          </div>
          <div>
            <label htmlFor="outcome" className="label">
              Outcome
            </label>
            <textarea id="outcome" rows={2} value={fields.outcome} onChange={(e) => setField("outcome", e.target.value)} className="field !min-h-0" />
          </div>
          <div>
            <label htmlFor="notes" className="label">
              Notes
            </label>
            <textarea id="notes" rows={4} value={fields.notes} onChange={(e) => setField("notes", e.target.value)} className="field" />
          </div>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="tags" className="label">
            Tags
          </label>
          <input id="tags" type="text" value={fields.tags} onChange={(e) => setField("tags", e.target.value)} placeholder="sleep, family, work" className="field" />
          <p className="hint">Separate with commas.</p>
        </div>
        <div>
          <label htmlFor="collectionName" className="label">
            Collection (optional)
          </label>
          <input id="collectionName" type="text" value={fields.collectionName} onChange={(e) => setField("collectionName", e.target.value)} placeholder="e.g. Morning pages" className="field" maxLength={80} />
        </div>
      </div>

      <div>
        <p className="label" id="voice-label">
          Voice note (optional)
        </p>
        {mediaUploadEnabled ? (
          <div className="space-y-3" aria-labelledby="voice-label">
            <VoiceRecorder onRecorded={(f) => (recorded.current = f)} />
            <div>
              <label htmlFor="voiceNote" className="text-sm text-[var(--atmo-muted)]">
                Or attach an audio file
              </label>
              <input id="voiceNote" ref={fileInputRef} type="file" accept="audio/*" className="mt-1 block max-w-full text-sm" />
            </div>
          </div>
        ) : (
          <p className="text-sm text-[var(--atmo-muted)]">Voice attachments are temporarily unavailable on this deployment.</p>
        )}
      </div>

      <div className="rounded-[var(--radius-md)] border hairline p-4">
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--forest)]" checked={aiAccessible} onChange={(e) => setAiAccessible(e.target.checked)} />
          <span>
            <span className="block font-medium">Share this entry with Temple Guide</span>
            <span className="hint !mt-0.5 block">
              Off by default. When on{guideAccessEnabled ? "" : " (and journal access is enabled in your privacy settings)"}, the Guide may read this entry to help you reflect. It is never shown to anyone else, and you can turn it off at any time.
            </span>
          </span>
        </label>
      </div>

      {error && (
        <p role="alert" className="text-sm text-[var(--danger)]">
          {error}
        </p>
      )}
      <div className="flex items-center gap-3">
        <button type="submit" disabled={isPending} className="btn btn-primary">
          {isPending ? "Saving…" : submitLabel}
        </button>
        {saved && !isPending && (
          <span role="status" className="text-sm text-[var(--atmo-muted)]">
            Saved.
          </span>
        )}
      </div>
    </form>
  );
}
