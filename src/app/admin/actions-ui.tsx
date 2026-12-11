"use client";

import { useState, useTransition } from "react";

/** Generic server-action form wrapper with inline error/success display. */
export function ActionForm({ action, children, className = "", success = "Saved." }: { action: (fd: FormData) => Promise<unknown>; children: React.ReactNode; className?: string; success?: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      className={className}
      action={(fd) =>
        start(async () => {
          setMsg(null);
          try {
            await action(fd);
            setMsg({ ok: true, text: success });
          } catch (e) {
            const m = (e as Error).message;
            setMsg({ ok: false, text: m.startsWith("[") ? "Please check the fields." : m });
          }
        })
      }
    >
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`mt-2 text-sm ${msg.ok ? "" : "text-[var(--danger)]"}`}>
          {msg.text}
        </p>
      )}
    </form>
  );
}

export function ActionButton({ action, label, confirmText, className = "btn btn-outline btn-sm" }: { action: () => Promise<unknown>; label: string; confirmText?: string; className?: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <span>
      <button type="button" className={className} disabled={pending} onClick={() => (!confirmText || confirm(confirmText)) && start(async () => { try { setErr(null); await action(); } catch (e) { setErr((e as Error).message); } })}>
        {pending ? "…" : label}
      </button>
      {err && <span role="alert" className="ml-2 text-xs text-[var(--danger)]">{err}</span>}
    </span>
  );
}
