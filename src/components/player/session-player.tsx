"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { noopSubscribe, supportsSpeechSynthesis } from "@/lib/browser";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AmbientEngine, type Soundscape } from "@/components/player/ambient";
import { RoomArt } from "@/components/art/room-art";
import { IconCaption, IconClose, IconHeart, IconPause, IconPlay, IconSound } from "@/components/ui/icons";
import { finishPracticeSession, rateSession, startPracticeSession } from "@/lib/actions/practice";
import { toggleFavorite } from "@/lib/actions/today";

interface Line {
  at: number;
  text: string;
  cue?: "inhale" | "exhale" | "hold" | "bell";
}

export interface PlayerPractice {
  id: string;
  slug: string;
  title: string;
  kind: string;
  durationSec: number;
  script: Line[];
  breathPattern: { inhale: number; hold: number; exhale: number; holdOut: number } | null;
  safetyNote: string;
  roomName: string | null;
  roomSlug: string | null;
  atmosphere: string;
  soundscape: string;
  audioUrl: string | null;
}

type Phase = "threshold" | "session" | "complete";

function fmt(s: number) {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function SessionPlayer({
  practice,
  signedIn,
  initiallyFavorite,
  journeyDayId,
  returnHref,
  textFirst,
}: {
  practice: PlayerPractice;
  signedIn: boolean;
  initiallyFavorite: boolean;
  journeyDayId: string | null;
  returnHref: string;
  textFirst: boolean;
}) {
  const router = useRouter();
  const isSilent = practice.kind === "SILENT";
  const [phase, setPhase] = useState<Phase>("threshold");
  const [duration, setDuration] = useState(practice.durationSec);
  const [ambientOn, setAmbientOn] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);
  const [bellOn, setBellOn] = useState(!textFirst);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [volume, setVolume] = useState(0.5);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [favorite, setFavorite] = useState(initiallyFavorite);
  const [helpfulness, setHelpfulness] = useState<number | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const speechSupported = useSyncExternalStore(noopSubscribe, supportsSpeechSynthesis, () => false);

  const engine = useRef<AmbientEngine | null>(null);
  const raf = useRef<number | null>(null);
  const lastTick = useRef<number | null>(null);
  const spokenIdx = useRef(-1);
  const idleTimer = useRef<number | null>(null);
  const exitRef = useRef<HTMLButtonElement | null>(null);
  const tRef = useRef(0);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  // Scale the script for silent sittings when the user picks a different length.
  const script: Line[] = useMemo(() => {
    if (!isSilent || duration === practice.durationSec) return practice.script;
    return [
      { at: 0, text: "Settle. The next bell will mark the end.", cue: "bell" },
      { at: Math.floor(duration / 2), text: "Halfway." },
      { at: duration - 5, text: "Gently return.", cue: "bell" },
    ];
  }, [isSilent, duration, practice.durationSec, practice.script]);

  const currentIdx = useMemo(() => {
    let idx = -1;
    for (let i = 0; i < script.length; i++) if (script[i].at <= t) idx = i;
    return idx;
  }, [script, t]);
  const current = currentIdx >= 0 ? script[currentIdx] : null;

  // Breath phase for the visual guide
  const breath = useMemo(() => {
    let cue: Line["cue"] | undefined;
    let since = 0;
    let span = 4;
    for (let i = currentIdx; i >= 0; i--) {
      const c = script[i].cue;
      if (c === "inhale" || c === "exhale" || c === "hold") {
        cue = c;
        since = t - script[i].at;
        const nextCue = script.slice(i + 1).find((l) => l.cue === "inhale" || l.cue === "exhale" || l.cue === "hold");
        span = nextCue ? nextCue.at - script[i].at : 4;
        break;
      }
    }
    return { cue, progress: Math.min(1, since / Math.max(1, span)) };
  }, [currentIdx, script, t]);

  useEffect(() => {
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
      engine.current?.dispose();
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!voiceOn || !speechSupported) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.82;
      u.pitch = 0.95;
      u.volume = 0.9;
      window.speechSynthesis.speak(u);
    },
    [voiceOn, speechSupported]
  );

  // Cue side-effects (voice, bell) when a new line begins
  useEffect(() => {
    if (phase !== "session" || !playing || currentIdx < 0 || currentIdx === spokenIdx.current) return;
    spokenIdx.current = currentIdx;
    const line = script[currentIdx];
    if (line.cue === "bell" && bellOn) engine.current?.bell(volume);
    if (!line.cue || line.cue === "bell") speak(line.text);
    else if (practice.breathPattern && voiceOn) speak(line.text);
  }, [currentIdx, phase, playing, script, bellOn, volume, speak, voiceOn, practice.breathPattern]);

  const tick = useCallback(
    (now: number) => {
      if (lastTick.current == null) lastTick.current = now;
      const dt = (now - lastTick.current) / 1000;
      lastTick.current = now;
      setT((prev) => {
        const nt = Math.min(duration, prev + dt);
        return nt;
      });
      raf.current = requestAnimationFrame(tick);
    },
    [duration]
  );

  const finish = useCallback(
    async (completed: boolean) => {
      if (raf.current) cancelAnimationFrame(raf.current);
      setPlaying(false);
      await engine.current?.stop();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      if (sessionId) {
        try {
          await finishPracticeSession({ sessionId, secondsPracticed: Math.round(tRef.current), completed });
        } catch {
          /* progress is best-effort; never block the person */
        }
      }
      setPhase("complete");
    },
    [sessionId]
  );

  useEffect(() => {
    if (phase !== "session" || t < duration) return;
    const id = window.setTimeout(() => void finish(true), 0);
    return () => window.clearTimeout(id);
  }, [t, duration, phase, finish]);

  async function begin() {
    engine.current = new AmbientEngine();
    engine.current.setVolume(volume);
    if (ambientOn || bellOn) {
      try {
        if (ambientOn) await engine.current.start(practice.soundscape as Soundscape);
        else await engine.current.resume();
      } catch {
        setAmbientOn(false);
      }
    }
    setPhase("session");
    setT(0);
    spokenIdx.current = -1;
    lastTick.current = null;
    setPlaying(true);
    raf.current = requestAnimationFrame(tick);
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: practice.title, artist: "Temple of Healing", album: practice.roomName ?? "Sanctuary" });
      navigator.mediaSession.setActionHandler("pause", () => pause());
      navigator.mediaSession.setActionHandler("play", () => resume());
    }
    try {
      const res = await startPracticeSession(practice.id, journeyDayId);
      setSessionId(res.sessionId);
    } catch {
      /* anonymous or offline: practice continues without recording */
    }
  }

  function pause() {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = null;
    setPlaying(false);
    engine.current?.pause();
    if ("speechSynthesis" in window) window.speechSynthesis.pause();
  }
  function resume() {
    lastTick.current = null;
    setPlaying(true);
    engine.current?.resume();
    if ("speechSynthesis" in window) window.speechSynthesis.resume();
    raf.current = requestAnimationFrame(tick);
  }
  function seek(to: number) {
    setT(Math.max(0, Math.min(duration - 1, to)));
    spokenIdx.current = -1;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }

  async function toggleAmbient() {
    if (!engine.current) return;
    if (ambientOn) {
      await engine.current.stop();
      setAmbientOn(false);
    } else {
      await engine.current.start(practice.soundscape as Soundscape);
      setAmbientOn(true);
    }
  }

  // Interface recedes during the session; any movement brings it back.
  const wake = useCallback(() => {
    setChromeVisible(true);
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => setChromeVisible(false), 3500);
  }, []);
  useEffect(() => {
    if (phase !== "session") return;
    const first = window.setTimeout(wake, 0);
    const onKey = (e: KeyboardEvent) => {
      wake();
      if (e.key === "Escape") void finish(false);
      if (e.key === " " && (e.target as HTMLElement)?.tagName !== "BUTTON") {
        e.preventDefault();
        if (playing) pause();
        else resume();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointermove", wake);
    window.addEventListener("touchstart", wake);
    return () => {
      window.clearTimeout(first);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("touchstart", wake);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, playing, wake]);

  async function onFavorite() {
    if (!signedIn) return router.push(`/sign-in?callbackUrl=/practice/${practice.slug}`);
    const res = await toggleFavorite("PRACTICE", practice.id);
    setFavorite(res.saved);
  }

  // ---------- THRESHOLD ----------
  if (phase === "threshold") {
    return (
      <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-8 sm:px-6 md:grid-cols-[0.8fr_1.2fr] md:items-center md:pt-14">
        <div className="mx-auto w-48 md:w-full md:max-w-sm">
          <RoomArt atmosphere={practice.atmosphere} className="w-full" />
        </div>
        <div>
          {practice.roomName && (
            <Link href={`/sanctuary/${practice.roomSlug}`} className="t-eyebrow hover:underline">
              {practice.roomName}
            </Link>
          )}
          <h1 className="t-display mt-3">{practice.title}</h1>
          <p className="mt-3 text-sm text-[var(--atmo-muted)]">
            {practice.kind.toLowerCase()} · {Math.round(duration / 60) || 1} min · text guidance{speechSupported ? ", optional voice" : ""}
          </p>

          {isSilent && (
            <fieldset className="mt-6">
              <legend className="label">Length</legend>
              <div className="flex flex-wrap gap-2">
                {[300, 600, 1200, 1800].map((s) => (
                  <button key={s} type="button" className="chip" aria-pressed={duration === s} onClick={() => setDuration(s)}>
                    {s / 60} min
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <fieldset className="mt-7">
            <legend className="label">Sound — nothing plays until you begin</legend>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="chip" aria-pressed={ambientOn} onClick={() => setAmbientOn(!ambientOn)}>
                Ambient: {practice.soundscape}
              </button>
              <button type="button" className="chip" aria-pressed={bellOn} onClick={() => setBellOn(!bellOn)}>
                Bell
              </button>
              {speechSupported && (
                <button type="button" className="chip" aria-pressed={voiceOn} onClick={() => setVoiceOn(!voiceOn)}>
                  Spoken guidance (device voice)
                </button>
              )}
              <button type="button" className="chip" aria-pressed={captionsOn} onClick={() => setCaptionsOn(!captionsOn)}>
                Captions
              </button>
            </div>
          </fieldset>

          <details className="mt-7 rounded-[var(--radius-md)] border hairline px-4 py-3 text-sm" open>
            <summary className="cursor-pointer font-medium">Before you begin</summary>
            <p className="mt-2 leading-relaxed text-[var(--atmo-muted)]">{practice.safetyNote}</p>
            <p className="mt-2 leading-relaxed text-[var(--atmo-muted)]">You can leave at any time with the close button or the Escape key.</p>
          </details>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button type="button" onClick={begin} className="btn btn-primary min-w-[10rem]">
              <IconPlay size={16} /> Begin
            </button>
            <button type="button" onClick={onFavorite} className="btn btn-outline" aria-pressed={favorite}>
              <IconHeart size={17} filled={favorite} /> {favorite ? "Saved" : "Save"}
            </button>
            <button type="button" onClick={() => setTranscriptOpen(!transcriptOpen)} className="btn btn-quiet" aria-expanded={transcriptOpen}>
              Transcript
            </button>
          </div>
          {transcriptOpen && <Transcript script={script} />}
        </div>
      </div>
    );
  }

  // ---------- COMPLETE ----------
  if (phase === "complete") {
    return createPortal(
      <div data-atmosphere="sanctum" className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[var(--stillness)] px-6 text-[var(--atmo-ink)]">
        <div className="rise max-w-md py-16 text-center">
          <p className="t-eyebrow">Complete</p>
          <h1 className="t-title mt-4">Take a moment before you move on.</h1>
          <p className="mt-3 text-[var(--atmo-muted)]">You practised for {fmt(t)}.</p>
          {signedIn && sessionId && (
            <fieldset className="mt-10">
              <legend className="label mx-auto">Did this help? (optional)</legend>
              <div className="mt-2 flex justify-center gap-2">
                {[1, 2, 3, 4, 5].map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={helpfulness === v}
                    aria-label={`${v} of 5`}
                    onClick={async () => {
                      setHelpfulness(v);
                      await rateSession(sessionId, v);
                    }}
                    className={`h-11 w-11 rounded-full border text-sm ${helpfulness === v ? "border-[var(--brass)] bg-[var(--brass)] text-[var(--stillness)]" : "border-[var(--line-strong)]"}`}
                  >
                    {v}
                  </button>
                ))}
              </div>
              {helpfulness && <p className="mt-3 text-sm text-[var(--atmo-muted)]">Thank you — noted privately.</p>}
            </fieldset>
          )}
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link href={`/journal/new?kind=REFLECTION&practice=${practice.slug}`} className="btn btn-primary">
              Write a reflection
            </Link>
            <Link href={returnHref} className="btn btn-outline !border-[var(--line-strong)]">
              Return
            </Link>
          </div>
          {!signedIn && (
            <p className="mt-8 text-sm text-[var(--atmo-muted)]">
              <Link href={`/sign-in?callbackUrl=/practice/${practice.slug}`} className="underline">
                Sign in
              </Link>{" "}
              to keep a private record of your practice.
            </p>
          )}
        </div>
      </div>,
      document.body
    );
  }

  // ---------- SESSION (immersive) ----------
  const scale = breath.cue === "inhale" ? 0.72 + 0.28 * breath.progress : breath.cue === "exhale" ? 1 - 0.28 * breath.progress : breath.cue === "hold" ? (script[currentIdx]?.text.startsWith("Rest") ? 0.72 : 1) : 0.86;

  return createPortal(
    <div data-atmosphere="sanctum" className="fixed inset-0 z-50 flex flex-col bg-[var(--stillness)] text-[var(--atmo-ink)]" role="region" aria-label={`${practice.title} — session in progress`}>
      <RoomArt atmosphere={practice.atmosphere} framed={false} className="pointer-events-none absolute inset-0 h-full w-full opacity-30" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_10%,var(--stillness)_75%)]" aria-hidden="true" />

      {/* top bar */}
      <div className={`relative flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] transition-opacity duration-700 ${chromeVisible ? "opacity-100" : "opacity-0"}`}>
        <p className="text-sm text-[var(--atmo-muted)]">{practice.title}</p>
        <button ref={exitRef} type="button" onClick={() => finish(false)} className="btn btn-quiet h-11 w-11 !p-0" aria-label="End session">
          <IconClose />
        </button>
      </div>

      {/* centre */}
      <div className="relative flex flex-1 flex-col items-center justify-center px-6">
        <div className="relative flex h-64 w-64 items-center justify-center sm:h-80 sm:w-80" aria-hidden="true">
          <div className="absolute inset-0 rounded-full border border-[rgba(195,171,125,0.25)]" />
          <div
            className="absolute inset-6 rounded-full bg-[radial-gradient(circle,rgba(195,171,125,0.35),rgba(195,171,125,0.05)_70%)] transition-transform ease-[var(--ease-breath)]"
            style={{ transform: `scale(${scale})`, transitionDuration: "900ms" }}
          />
          <div className="h-2 w-2 rounded-full bg-[var(--brass)]" />
        </div>
        <div aria-live="polite" className="mt-10 min-h-[5.5rem] max-w-xl text-center">
          {captionsOn && current && (
            <p key={currentIdx} className="fade-in font-display text-[clamp(1.35rem,1.1rem+1vw,1.9rem)] leading-snug">
              {current.text}
            </p>
          )}
        </div>
      </div>

      {/* controls */}
      <div className={`relative px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] transition-opacity duration-700 ${chromeVisible ? "opacity-100" : "opacity-0 focus-within:opacity-100"}`}>
        <div className="mx-auto max-w-xl">
          <div className="flex items-center gap-3 text-xs tabular-nums text-[var(--atmo-muted)]">
            <span>{fmt(t)}</span>
            <input
              type="range"
              min={0}
              max={duration}
              step={1}
              value={Math.floor(t)}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Seek"
              aria-valuetext={`${fmt(t)} of ${fmt(duration)}`}
              className="h-1 flex-1 accent-[var(--brass)]"
            />
            <span>{fmt(duration)}</span>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <button type="button" className="btn btn-quiet h-11 w-11 !p-0" onClick={() => setCaptionsOn(!captionsOn)} aria-pressed={captionsOn} aria-label="Captions">
              <IconCaption />
            </button>
            <button type="button" className="btn btn-quiet h-11 px-3 text-sm" onClick={() => seek(t - 15)} aria-label="Back 15 seconds">
              −15
            </button>
            <button
              type="button"
              onClick={() => (playing ? pause() : resume())}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--brass)] text-[var(--stillness)]"
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? <IconPause size={24} /> : <IconPlay size={24} />}
            </button>
            <button type="button" className="btn btn-quiet h-11 px-3 text-sm" onClick={() => seek(t + 15)} aria-label="Forward 15 seconds">
              +15
            </button>
            <button type="button" className="btn btn-quiet h-11 w-11 !p-0" onClick={toggleAmbient} aria-pressed={ambientOn} aria-label={ambientOn ? "Turn ambient sound off" : "Turn ambient sound on"}>
              <IconSound off={!ambientOn} />
            </button>
          </div>
          {ambientOn && (
            <label className="mt-3 flex items-center justify-center gap-3 text-xs text-[var(--atmo-muted)]">
              Volume
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  engine.current?.setVolume(v);
                }}
                className="w-40 accent-[var(--brass)]"
              />
            </label>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

function Transcript({ script }: { script: Line[] }) {
  const lines = script.filter((l) => !l.cue || l.cue === "bell");
  const breathCount = script.filter((l) => l.cue === "inhale").length;
  return (
    <ol className="mt-5 space-y-2 border-l hairline pl-4 text-sm text-[var(--atmo-muted)]">
      {lines.map((l, i) => (
        <li key={i}>
          <span className="mr-3 tabular-nums opacity-60">{fmt(l.at)}</span>
          {l.text}
        </li>
      ))}
      {breathCount > 0 && <li className="italic">Includes {breathCount} guided breath cycles.</li>}
    </ol>
  );
}
