"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveContent, submitContentForReview, assistContent } from "@/lib/actions/content";
import { IMPRINT_META, TYPE_LABEL } from "@/lib/content/studios";

export interface EditorContent {
  id?: string;
  type?: string;
  imprint?: string;
  title?: string;
  summary?: string;
  body?: string | null;
  slides?: { heading: string; text: string }[];
  mediaUrl?: string | null;
  durationSec?: number | null;
  transcript?: string | null;
  chapters?: { at: number; title: string }[];
  topics?: string[];
  premium?: boolean;
  rightsHolder?: string;
  license?: string;
  rightsNotes?: string | null;
  status?: string;
  reviewNotes?: string | null;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function ContentEditor({ content, basePath, allowImprints }: { content?: EditorContent; basePath: string; allowImprints: string[] }) {
  const router = useRouter();
  const [type, setType] = useState(content?.type ?? "ARTICLE");
  const [slides, setSlides] = useState(content?.slides?.length ? content.slides : [{ heading: "", text: "" }]);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [assistOut, setAssistOut] = useState<string | null>(null);
  const hasMedia = ["VIDEO", "SHORT", "PODCAST", "AUDIO", "SLEEP_STORY", "LIVE_RECORDING"].includes(type);

  function runAssist(task: string) {
    const form = document.getElementById("content-form") as HTMLFormElement;
    const fd = new FormData(form);
    const text = [fd.get("title"), fd.get("summary"), fd.get("body"), fd.get("transcript")].filter(Boolean).join("\n\n");
    start(async () => {
      try {
        const r = await assistContent(task, text);
        setAssistOut(r.text);
      } catch (e) {
        setAssistOut((e as Error).message);
      }
    });
  }

  return (
    <div className="grid gap-10 xl:grid-cols-[1fr_18rem]">
      <form
        id="content-form"
        action={(fd) =>
          start(async () => {
            setMsg(null);
            try {
              const r = await saveContent(fd);
              setMsg("Saved as draft.");
              if (!content?.id) router.push(`${basePath}/${r.id}`);
              else router.refresh();
            } catch (e) {
              setMsg((e as Error).message.includes("Expected") || (e as Error).message.includes("Too small") ? "Please complete the required fields: title, summary (10+ characters), rights holder and licence." : (e as Error).message);
            }
          })
        }
        className="space-y-6"
      >
        {content?.id && <input type="hidden" name="id" value={content.id} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="type" className="label">Format</label>
            <select id="type" name="type" value={type} onChange={(e) => setType(e.target.value)} className="field">
              {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="imprint" className="label">Imprint</label>
            <select id="imprint" name="imprint" defaultValue={content?.imprint ?? allowImprints[0]} className="field">
              {allowImprints.map((k) => <option key={k} value={k}>{IMPRINT_META[k]?.name ?? k}</option>)}
            </select>
          </div>
        </div>
        <div><label htmlFor="title" className="label">Title</label><input id="title" name="title" required minLength={3} maxLength={160} defaultValue={content?.title} className="field" /></div>
        <div><label htmlFor="summary" className="label">Summary</label><textarea id="summary" name="summary" required minLength={10} maxLength={600} defaultValue={content?.summary} className="field !min-h-20" /></div>
        {type === "CAROUSEL" ? (
          <fieldset>
            <legend className="label">Slides</legend>
            <ol className="space-y-3">
              {slides.map((s, i) => (
                <li key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                  <input name="slideHeading" aria-label={`Slide ${i + 1} heading`} defaultValue={s.heading} maxLength={120} className="field" placeholder={`Slide ${i + 1} heading`} />
                  <input name="slideText" aria-label={`Slide ${i + 1} text`} defaultValue={s.text} maxLength={400} className="field" placeholder="Text" />
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => setSlides(slides.filter((_, j) => j !== i))}>Remove</button>
                </li>
              ))}
            </ol>
            <button type="button" className="btn btn-quiet btn-sm mt-2" onClick={() => setSlides([...slides, { heading: "", text: "" }])}>+ Add slide</button>
          </fieldset>
        ) : (
          <div><label htmlFor="body" className="label">{hasMedia ? "Show notes (markdown, optional)" : "Body (markdown)"}</label><textarea id="body" name="body" rows={14} defaultValue={content?.body ?? ""} className="field font-mono text-sm" /></div>
        )}
        {hasMedia && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><label htmlFor="mediaUrl" className="label">Media link (https — your media CDN, YouTube or Vimeo)</label><input id="mediaUrl" name="mediaUrl" type="url" defaultValue={content?.mediaUrl ?? ""} className="field" /></div>
            <div><label htmlFor="mediaFile" className="label">…or upload audio (≤15 MB)</label><input id="mediaFile" name="mediaFile" type="file" accept="audio/*" className="block max-w-full text-sm" /></div>
            <div><label htmlFor="durationMin" className="label">Duration (minutes)</label><input id="durationMin" name="durationMin" type="number" min={0} step={0.5} defaultValue={content?.durationSec ? content.durationSec / 60 : ""} className="field" /></div>
            <div className="sm:col-span-2"><label htmlFor="transcript" className="label">Transcript (required for accessibility before publishing audio/video)</label><textarea id="transcript" name="transcript" rows={6} defaultValue={content?.transcript ?? ""} className="field text-sm" /></div>
            <div className="sm:col-span-2"><label htmlFor="chapters" className="label">Chapters (one per line: mm:ss Title)</label><textarea id="chapters" name="chapters" rows={4} defaultValue={(content?.chapters ?? []).map((c) => `${fmt(c.at)} ${c.title}`).join("\n")} className="field font-mono text-sm" /></div>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="topics" className="label">Topics</label><input id="topics" name="topics" defaultValue={(content?.topics ?? []).join(", ")} placeholder="sleep, breath" className="field" /></div>
          <div><label htmlFor="thumbnailFile" className="label">Thumbnail (image)</label><input id="thumbnailFile" name="thumbnailFile" type="file" accept="image/jpeg,image/png,image/webp" className="block max-w-full text-sm" /></div>
        </div>
        <fieldset className="surface grid gap-4 p-5 sm:grid-cols-2">
          <legend className="px-1 font-medium">Rights & licensing</legend>
          <div><label htmlFor="rightsHolder" className="label">Rights holder</label><input id="rightsHolder" name="rightsHolder" required defaultValue={content?.rightsHolder ?? ""} className="field" /></div>
          <div>
            <label htmlFor="license" className="label">Licence</label>
            <select id="license" name="license" defaultValue={content?.license ?? "original"} className="field">
              <option value="original">Original work</option><option value="licensed">Licensed</option><option value="permission">Used with written permission</option><option value="cc-by">CC BY</option><option value="cc-by-sa">CC BY-SA</option><option value="public-domain">Public domain</option>
            </select>
          </div>
          <div className="sm:col-span-2"><label htmlFor="rightsNotes" className="label">Rights notes (licence reference, permissions, music, likeness consent)</label><textarea id="rightsNotes" name="rightsNotes" defaultValue={content?.rightsNotes ?? ""} className="field !min-h-20" /></div>
          <p className="hint sm:col-span-2">Only upload media you own or are licensed to use. Never present AI-generated or stock footage as a real expert, patient or session.</p>
        </fieldset>
        <label className="flex items-center gap-3"><input type="checkbox" name="premium" defaultChecked={content?.premium} className="h-5 w-5 accent-[var(--forest)]" /> Temple Plus only</label>
        {msg && <p role="status" className="text-sm">{msg}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary" disabled={pending}>Save draft</button>
          {content?.id && ["DRAFT", "CHANGES_REQUESTED"].includes(content.status ?? "") && (
            <button type="button" className="btn btn-outline" disabled={pending} onClick={() => start(async () => { try { await submitContentForReview(content.id!); setMsg("Submitted for editorial review."); router.refresh(); } catch (e) { setMsg((e as Error).message); } })}>
              Submit for review
            </button>
          )}
        </div>
      </form>
      <aside className="space-y-6 xl:sticky xl:top-24 xl:self-start">
        {content?.status && (
          <div className="surface p-5 text-sm">
            <p className="label">Status</p>
            <p className="capitalize">{content.status.toLowerCase().replace("_", " ")}</p>
            {content.reviewNotes && <p className="mt-2 text-[var(--atmo-muted)]">{content.reviewNotes}</p>}
          </div>
        )}
        <div className="surface p-5">
          <p className="label">AI assistance (drafts only)</p>
          <div className="flex flex-wrap gap-1.5">
            {[["summary", "Summary"], ["chapters", "Chapters"], ["captions", "Social captions"], ["clips", "Clip ideas"], ["article", "Article outline"], ["translate_hi", "Hindi draft"]].map(([k, l]) => (
              <button key={k} type="button" className="chip !min-h-8 !px-3 text-xs" disabled={pending} onClick={() => runAssist(k)}>{l}</button>
            ))}
          </div>
          {assistOut && <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-md border hairline p-3 text-xs">{assistOut}</pre>}
          <p className="hint">Suggestions are never published automatically. Review every word.</p>
        </div>
      </aside>
    </div>
  );
}
