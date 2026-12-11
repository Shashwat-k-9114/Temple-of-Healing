"use client";

import { useRef, useState, useTransition } from "react";
import { addComment } from "@/lib/actions/commons";

export function CommentForm({ postId }: { postId: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form ref={ref} className="mt-8" action={(fd) => start(async () => { try { const r = await addComment(fd); ref.current?.reset(); setMsg(r.held ? "Your reply is awaiting review." : null); } catch (e) { setMsg((e as Error).message); } })}>
      <input type="hidden" name="postId" value={postId} />
      <label htmlFor="reply" className="label">Reply</label>
      <textarea id="reply" name="body" required maxLength={2000} className="field !min-h-24" />
      <button type="submit" className="btn btn-primary btn-sm mt-3" disabled={pending}>Reply</button>
      {msg && <p role="status" className="mt-2 text-sm">{msg}</p>}
    </form>
  );
}
