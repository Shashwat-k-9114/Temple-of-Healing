"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { noopSubscribe, supportsMediaRecorder } from "@/lib/browser";

/**
 * In-browser voice journaling. Degrades gracefully: if MediaRecorder or the
 * microphone is unavailable, it explains why and the file input remains.
 * Recording never starts without a click; the mic is released immediately after.
 */
export function VoiceRecorder({ onRecorded }: { onRecorded: (file: File | null) => void }) {
  const supported = useSyncExternalStore(noopSubscribe, supportsMediaRecorder, () => null as boolean | null);
  const [state, setState] = useState<"idle" | "recording" | "done" | "denied">("idle");
  const [seconds, setSeconds] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunks.current = [];
      mr.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const type = mr.mimeType || "audio/webm";
        const blob = new Blob(chunks.current, { type });
        const file = new File([blob], `voice-note.${type.includes("mp4") ? "m4a" : "webm"}`, { type });
        onRecorded(file);
        setUrl(URL.createObjectURL(blob));
        setState("done");
      };
      mr.start();
      rec.current = mr;
      setSeconds(0);
      setState("recording");
      timer.current = window.setInterval(() => setSeconds((s) => (s >= 600 ? (stop(), s) : s + 1)), 1000);
    } catch {
      setState("denied");
    }
  }
  function stop() {
    if (timer.current) clearInterval(timer.current);
    rec.current?.stop();
  }
  function discard() {
    onRecorded(null);
    if (url) URL.revokeObjectURL(url);
    setUrl(null);
    setState("idle");
  }

  if (supported === false) return <p className="text-sm text-[var(--atmo-muted)]">Recording isn&apos;t supported in this browser — you can attach a file instead.</p>;
  if (supported === null) return null;

  return (
    <div className="flex flex-wrap items-center gap-3">
      {state === "idle" && (
        <button type="button" onClick={start} className="btn btn-outline btn-sm">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--earth)]" aria-hidden="true" /> Record a voice note
        </button>
      )}
      {state === "recording" && (
        <>
          <button type="button" onClick={stop} className="btn btn-primary btn-sm">
            Stop recording
          </button>
          <span role="status" className="tabular-nums text-sm">
            Recording… {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
          </span>
        </>
      )}
      {state === "done" && url && (
        <>
          <audio controls src={url} className="h-10 max-w-full" />
          <button type="button" onClick={discard} className="btn btn-quiet btn-sm">
            Discard
          </button>
        </>
      )}
      {state === "denied" && <p className="text-sm text-[var(--atmo-muted)]">Microphone access wasn&apos;t allowed. You can enable it in your browser settings, or attach a file instead.</p>}
    </div>
  );
}
