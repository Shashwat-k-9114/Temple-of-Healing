"use client";

import { useRef, useState } from "react";

export function Carousel({ slides, title }: { slides: { heading: string; text: string }[]; title: string }) {
  const [i, setI] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const go = (n: number) => {
    const next = Math.max(0, Math.min(slides.length - 1, n));
    setI(next);
    track.current?.children[next]?.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
  };
  return (
    <section aria-roledescription="carousel" aria-label={title} className="mb-10">
      <div
        ref={track}
        className="scrollbar-none flex snap-x snap-mandatory gap-4 overflow-x-auto"
        onScroll={(e) => {
          const el = e.currentTarget;
          setI(Math.round(el.scrollLeft / el.clientWidth));
        }}
      >
        {slides.map((s, n) => (
          <div key={n} role="group" aria-roledescription="slide" aria-label={`${n + 1} of ${slides.length}`} className="flex aspect-square w-full shrink-0 snap-start flex-col justify-end rounded-[var(--radius-lg)] bg-[var(--forest)] p-8 text-[#efe9dd] sm:aspect-[4/3]">
            <p className="font-display text-[clamp(1.6rem,1.2rem+2vw,2.4rem)] leading-tight">{s.heading}</p>
            <p className="mt-3 max-w-md text-[1.05rem] text-[#cfc9bb]">{s.text}</p>
            <p className="mt-6 text-xs tracking-[0.2em] text-[var(--brass)]">{n + 1} / {slides.length}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between">
        <button type="button" className="btn btn-outline btn-sm" onClick={() => go(i - 1)} disabled={i === 0}>Previous</button>
        <div className="flex gap-1.5" aria-hidden="true">{slides.map((_, n) => <span key={n} className={`h-1.5 w-1.5 rounded-full ${n === i ? "bg-[var(--forest)]" : "bg-[var(--line-strong)]"}`} />)}</div>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => go(i + 1)} disabled={i === slides.length - 1}>Next</button>
      </div>
    </section>
  );
}
