"use client";

import { useRef, useState, useTransition } from "react";
import { createPost } from "@/lib/actions/commons";

export function Composer({ communities, defaultCommunity }: { communities: { id: string; name: string }[]; defaultCommunity?: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [question, setQuestion] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={form}
      className="surface p-4"
      action={(fd) =>
        start(async () => {
          setMsg(null);
          try {
            const r = await createPost(fd);
            form.current?.reset();
            setMsg(r.crisis ? "Your post is held privately. If you're struggling right now, please reach out: Tele-MANAS 14416 (free, 24×7) or 112 in an emergency." : r.status === "PENDING_REVIEW" ? "Thanks — a moderator will review this before it appears." : "Posted.");
          } catch (e) {
            setMsg((e as Error).message);
          }
        })
      }
    >
      <label htmlFor="post-body" className="sr-only">Share with the Commons</label>
      <textarea id="post-body" name="body" rows={3} maxLength={5000} className="field !min-h-0 !border-0 !bg-transparent !p-1 !shadow-none" placeholder={question ? "Ask the community or an expert…" : "Share something you learned, noticed or are grateful for…"} />
      <input type="hidden" name="kind" value={question ? "QUESTION" : "TEXT"} />
      <div className="mt-2 flex flex-wrap items-center gap-2 border-t hairline pt-3">
        <select name="communityId" defaultValue={defaultCommunity ?? ""} className="field !min-h-9 !w-auto !py-1 text-sm" aria-label="Community">
          <option value="">Everyone</option>
          {communities.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
        </select>
        <input name="topics" placeholder="topics, comma separated" className="field !min-h-9 !w-44 !py-1 text-sm" aria-label="Topics" />
        <label className="btn btn-quiet btn-sm cursor-pointer">
          Image
          <input type="file" name="image" accept="image/jpeg,image/png,image/webp" className="sr-only" />
        </label>
        <button type="button" className="chip !min-h-9 text-sm" aria-pressed={question} onClick={() => setQuestion(!question)}>Question</button>
        <button type="submit" className="btn btn-primary btn-sm ml-auto" disabled={pending}>{pending ? "Posting…" : "Post"}</button>
      </div>
      <p className="mt-2 text-xs text-[var(--atmo-muted)]">Share experience, not prescriptions. Posts claiming cures or advising people to stop treatment are held for review.</p>
      {msg && <p role="status" className="mt-2 text-sm">{msg}</p>}
    </form>
  );
}
