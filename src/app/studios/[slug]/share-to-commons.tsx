"use client";

import { useState, useTransition } from "react";
import { createPost } from "@/lib/actions/commons";

export function ShareToCommons({ contentId }: { contentId: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string | null>(null);
  if (done) return <span role="status" className="btn btn-quiet">{done}</span>;
  return (
    <div>
      <button type="button" className="btn btn-quiet" aria-expanded={open} onClick={() => setOpen(!open)}>Share to Commons</button>
      {open && (
        <form
          className="mt-3 flex w-full max-w-lg gap-2"
          action={(fd) => start(async () => { const r = await createPost(fd); setDone(r.status === "PENDING_REVIEW" ? "Sent for review" : "Shared"); })}
        >
          <input type="hidden" name="sharedContentId" value={contentId} />
          <input type="hidden" name="kind" value="SHARE" />
          <label htmlFor="share-text" className="sr-only">Add a thought</label>
          <input id="share-text" name="body" value={text} onChange={(e) => setText(e.target.value)} className="field" placeholder="Add a thought (optional)" maxLength={2000} />
          <button type="submit" className="btn btn-primary" disabled={pending}>Share</button>
        </form>
      )}
    </div>
  );
}
