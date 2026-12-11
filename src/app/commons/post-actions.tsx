"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { react, blockOrMute, deleteOwnPost } from "@/lib/actions/commons";

const KINDS = [
  ["grateful", "Grateful"],
  ["insightful", "Insightful"],
  ["support", "Sending support"],
] as const;

export function PostActions({ postId, authorId, viewerId, counts, mine, comments }: { postId: string; authorId: string; viewerId: string | null; counts: Record<string, number>; mine: string | null; comments: number }) {
  const [pending, start] = useTransition();
  const [current, setCurrent] = useState(mine);
  const [local, setLocal] = useState(counts);
  const [menu, setMenu] = useState(false);
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
      {KINDS.map(([k, label]) => (
        <button
          key={k}
          type="button"
          disabled={!viewerId || pending}
          aria-pressed={current === k}
          onClick={() =>
            start(async () => {
              const next = { ...local };
              if (current) next[current] = Math.max(0, (next[current] ?? 1) - 1);
              if (current !== k) next[k] = (next[k] ?? 0) + 1;
              setLocal(next);
              setCurrent(current === k ? null : k);
              await react(postId, k);
            })
          }
          className={`rounded-full border px-2.5 py-1 ${current === k ? "border-[var(--forest)] bg-[var(--forest)] text-[var(--ivory-50)]" : "hairline text-[var(--atmo-muted)] hover:text-[var(--atmo-ink)]"}`}
        >
          {label}
          {local[k] ? ` · ${local[k]}` : ""}
        </button>
      ))}
      <Link href={`/commons/post/${postId}`} className="rounded-full px-2.5 py-1 text-[var(--atmo-muted)] hover:text-[var(--atmo-ink)]">
        {comments} {comments === 1 ? "reply" : "replies"}
      </Link>
      {viewerId && (
        <span className="relative ml-auto">
          <button type="button" className="rounded-full px-2 py-1 text-[var(--atmo-muted)]" aria-expanded={menu} aria-label="More actions" onClick={() => setMenu(!menu)}>
            •••
          </button>
          {menu && (
            <span className="surface absolute right-0 z-10 mt-1 block w-44 p-1 shadow-[var(--shadow-lift)]">
              {viewerId === authorId ? (
                <button type="button" className="block w-full rounded px-3 py-2 text-left hover:bg-[color-mix(in_oklab,var(--atmo-ink)_6%,transparent)]" onClick={() => confirm("Delete this post?") && start(() => deleteOwnPost(postId))}>Delete post</button>
              ) : (
                <>
                  <Link href={`/commons/report?type=post&id=${postId}`} className="block rounded px-3 py-2 hover:bg-[color-mix(in_oklab,var(--atmo-ink)_6%,transparent)]">Report</Link>
                  <button type="button" className="block w-full rounded px-3 py-2 text-left hover:bg-[color-mix(in_oklab,var(--atmo-ink)_6%,transparent)]" onClick={() => start(() => blockOrMute(authorId, true))}>Mute author</button>
                  <button type="button" className="block w-full rounded px-3 py-2 text-left hover:bg-[color-mix(in_oklab,var(--atmo-ink)_6%,transparent)]" onClick={() => confirm("Block this person? They won't be able to reply to you.") && start(() => blockOrMute(authorId, false))}>Block author</button>
                </>
              )}
            </span>
          )}
        </span>
      )}
    </div>
  );
}
