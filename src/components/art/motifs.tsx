/**
 * Original Temple of Healing motifs — drawn for this product, no third-party
 * assets. Vocabulary: the cusped arch (jharokha), jaali lattice, stepwell
 * geometry, bindu (point of origin), still water lines.
 * All decorative SVGs are aria-hidden; meaning is always carried by text.
 */
import type { CSSProperties } from "react";

/** The mark: a cusped arch holding a rising bindu over a line of water. */
export function Mark({ size = 28, className = "", title }: { size?: number; className?: string; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <path
        d="M6 28V15.5C6 9.7 10.5 5 16 3c5.5 2 10 6.7 10 12.5V28"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path d="M10.5 28V17.2c0-3.6 2.3-6.6 5.5-8 3.2 1.4 5.5 4.4 5.5 8V28" fill="none" stroke="currentColor" strokeWidth="1" strokeOpacity="0.55" />
      <circle cx="16" cy="17.5" r="2.1" fill="currentColor" />
      <path d="M4 28h24" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M9 30.5h14" stroke="currentColor" strokeWidth="1" strokeOpacity="0.5" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <Mark size={26} />
      <span className="font-display text-[1.15rem] leading-none tracking-[-0.01em]">
        Temple <span className="italic text-[0.95em] opacity-80">of</span> Healing
      </span>
    </span>
  );
}

/** Cusped (multifoil) arch path, normalised to a 100×140 box. */
export const ARCH_PATH =
  "M0 140 V62 C0 50 6 42 12 38 C10 30 16 22 24 21 C26 12 34 7 42 8 C44 3 47 1 50 0 C53 1 56 3 58 8 C66 7 74 12 76 21 C84 22 90 30 88 38 C94 42 100 50 100 62 V140 Z";

/** A soft arch window containing a gradient "sky" — used as hero art and room thresholds. */
export function ArchWindow({
  from = "#e9d9b9",
  to = "#f6f0e4",
  className = "",
  children,
  style,
}: {
  from?: string;
  to?: string;
  className?: string;
  children?: React.ReactNode;
  style?: CSSProperties;
}) {
  const id = `arch-${from.replace("#", "")}-${to.replace("#", "")}`;
  return (
    <svg viewBox="0 0 100 140" className={className} style={style} aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
        <clipPath id={`${id}-c`}>
          <path d={ARCH_PATH} />
        </clipPath>
      </defs>
      <path d={ARCH_PATH} fill={`url(#${id}-g)`} />
      <g clipPath={`url(#${id}-c)`}>{children}</g>
      <path d={ARCH_PATH} fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="0.5" />
    </svg>
  );
}

/** Jaali lattice — eight-point star tessellation, as a repeating background. */
export function JaaliPattern({ opacity = 0.08, className = "" }: { opacity?: number; className?: string }) {
  return (
    <svg className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} aria-hidden="true">
      <defs>
        <pattern id="jaali" width="40" height="40" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="0.6" opacity={opacity}>
            <path d="M20 4 L24 16 L36 20 L24 24 L20 36 L16 24 L4 20 L16 16 Z" />
            <rect x="12" y="12" width="16" height="16" transform="rotate(45 20 20)" />
            <circle cx="20" cy="20" r="2" />
            <path d="M0 0 L4 4 M40 0 L36 4 M0 40 L4 36 M40 40 L36 36" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#jaali)" />
    </svg>
  );
}

/** Stepwell — nested descending terraces, inspired by Rajasthan's baoris. */
export function Stepwell({ className = "", tiers = 7 }: { className?: string; tiers?: number }) {
  const rows = Array.from({ length: tiers }, (_, i) => i);
  return (
    <svg viewBox="0 0 200 120" className={className} aria-hidden="true">
      {rows.map((i) => {
        const inset = i * 12;
        const y = i * 14;
        return <path key={i} d={`M${inset} ${y + 14} H${200 - inset} M${inset + 6} ${y + 14} V${y} H${194 - inset} V${y + 14}`} fill="none" stroke="currentColor" strokeWidth="0.6" strokeOpacity={0.5 - i * 0.05} />;
      })}
      <rect x={tiers * 12 + 4} y={tiers * 14} width={200 - (tiers * 12 + 4) * 2} height="8" fill="currentColor" fillOpacity="0.12" />
    </svg>
  );
}

/** Still-water lines — horizontal ripples of decreasing length. */
export function WaterLines({ className = "", count = 6 }: { className?: string; count?: number }) {
  return (
    <svg viewBox="0 0 200 40" className={className} aria-hidden="true" preserveAspectRatio="none">
      {Array.from({ length: count }, (_, i) => {
        const w = 180 - i * 26;
        const x = (200 - w) / 2;
        return <line key={i} x1={x} x2={x + w} y1={6 + i * 6} y2={6 + i * 6} stroke="currentColor" strokeWidth="0.7" strokeOpacity={0.55 - i * 0.07} strokeLinecap="round" />;
      })}
    </svg>
  );
}

/** The day's arc with the sun/moon placed by local hour. */
export function SunPath({ hour, className = "" }: { hour: number; className?: string }) {
  const t = Math.min(1, Math.max(0, (hour - 5) / 15)); // 05:00 → 20:00
  const x = 10 + t * 180;
  const y = 70 - Math.sin(t * Math.PI) * 58;
  const night = hour < 5 || hour >= 20;
  return (
    <svg viewBox="0 0 200 80" className={className} aria-hidden="true">
      <path d="M10 70 Q100 -46 190 70" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="0.8" strokeDasharray="1 3" />
      <line x1="0" x2="200" y1="70.5" y2="70.5" stroke="currentColor" strokeOpacity="0.3" strokeWidth="0.6" />
      {night ? (
        <g transform="translate(160 22)">
          <circle r="7" fill="currentColor" fillOpacity="0.85" />
          <circle r="7" cx="3.5" cy="-2" fill="var(--atmo-bg)" />
        </g>
      ) : (
        <g transform={`translate(${x} ${y})`}>
          <circle r="11" fill="var(--brass)" fillOpacity="0.18" />
          <circle r="5.5" fill="var(--brass)" />
        </g>
      )}
    </svg>
  );
}
