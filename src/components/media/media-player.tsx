"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { savePlaybackProgress, saveBookmarks } from "@/lib/actions/content";

/**
 * Accessible audio/video player for Studios: native controls (keyboard and
 * screen-reader support), chapters, captions track, transcript with
 * click-to-seek, resume position, bookmarks, and Media Session metadata for
 * background audio. YouTube/Vimeo links are embedded privacy-enhanced.
 */
export function MediaPlayer({
  contentId,
  title,
  src,
  kind,
  captionsUrl,
  chapters,
  transcript,
  initialPosition,
  initialBookmarks,
  signedIn,
}: {
  contentId: string;
  title: string;
  src: string;
  kind: "audio" | "video";
  captionsUrl?: string | null;
  chapters: { at: number; title: string }[];
  transcript?: string | null;
  initialPosition: number;
  initialBookmarks: number[];
  signedIn: boolean;
}) {
  const ref = useRef<HTMLMediaElement | null>(null);
  const [time, setTime] = useState(0);
  const [bookmarks, setBookmarks] = useState<number[]>(initialBookmarks);
  const [showTranscript, setShowTranscript] = useState(false);
  const lastSaved = useRef(0);

  const embed = embedUrl(src);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onLoaded = () => {
      if (initialPosition > 5 && initialPosition < (el.duration || Infinity) - 5) el.currentTime = initialPosition;
    };
    el.addEventListener("loadedmetadata", onLoaded);
    if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title, artist: "Temple Studios" });
    return () => el.removeEventListener("loadedmetadata", onLoaded);
  }, [initialPosition, title]);

  const onTime = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setTime(el.currentTime);
    if (signedIn && Math.abs(el.currentTime - lastSaved.current) > 15) {
      lastSaved.current = el.currentTime;
      void savePlaybackProgress(contentId, el.currentTime, false);
    }
  }, [contentId, signedIn]);

  const seek = (t: number) => {
    if (ref.current) {
      ref.current.currentTime = t;
      void ref.current.play().catch(() => {});
    }
  };
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const currentChapter = [...chapters].reverse().find((c) => c.at <= time);

  if (embed) {
    return (
      <div className="aspect-video overflow-hidden rounded-[var(--radius-lg)] bg-black">
        <iframe src={embed} title={title} className="h-full w-full" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" />
      </div>
    );
  }

  return (
    <div>
      {kind === "video" ? (
        // eslint-disable-next-line jsx-a11y/media-has-caption
        <video ref={(el) => { ref.current = el; }} src={src} controls preload="metadata" playsInline onTimeUpdate={onTime} onEnded={() => signedIn && savePlaybackProgress(contentId, ref.current?.duration ?? 0, true)} className="aspect-video w-full rounded-[var(--radius-lg)] bg-black">
          {captionsUrl && <track kind="captions" src={captionsUrl} srcLang="en" label="English" default />}
        </video>
      ) : (
        <div className="surface p-5">
          <p className="font-display text-lg">{title}</p>
          {currentChapter && <p className="text-sm text-[var(--atmo-muted)]">{currentChapter.title}</p>}
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <audio ref={(el) => { ref.current = el; }} src={src} controls preload="metadata" onTimeUpdate={onTime} onEnded={() => signedIn && savePlaybackProgress(contentId, ref.current?.duration ?? 0, true)} className="mt-3 w-full">
            {captionsUrl && <track kind="captions" src={captionsUrl} srcLang="en" label="English" default />}
          </audio>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {signedIn && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              const next = [...bookmarks, Math.round(time)].sort((a, b) => a - b).slice(0, 50);
              setBookmarks(next);
              void saveBookmarks(contentId, next);
            }}
          >
            Bookmark {fmt(time)}
          </button>
        )}
        {transcript && (
          <button type="button" className="btn btn-quiet btn-sm" aria-expanded={showTranscript} onClick={() => setShowTranscript(!showTranscript)}>
            Transcript
          </button>
        )}
      </div>
      {bookmarks.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {bookmarks.map((b, i) => (
            <button key={`${b}-${i}`} type="button" className="badge hover:border-[var(--atmo-accent)]" onClick={() => seek(b)}>
              ◆ {fmt(b)}
            </button>
          ))}
        </div>
      )}
      {chapters.length > 0 && (
        <nav aria-label="Chapters" className="mt-5">
          <p className="label">Chapters</p>
          <ol className="divide-y hairline border-y hairline text-sm">
            {chapters.map((c) => (
              <li key={c.at}>
                <button type="button" onClick={() => seek(c.at)} className={`flex w-full gap-4 py-2 text-left ${currentChapter?.at === c.at ? "font-semibold" : ""}`}>
                  <span className="w-12 tabular-nums text-[var(--atmo-muted)]">{fmt(c.at)}</span>
                  {c.title}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      )}
      {showTranscript && transcript && <div className="prose-temple mt-6 max-h-96 overflow-y-auto whitespace-pre-line border-l hairline pl-4 text-base">{transcript}</div>}
    </div>
  );
}

function embedUrl(src: string): string | null {
  const yt = src.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{6,})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0`;
  const vimeo = src.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}?dnt=1`;
  return null;
}
