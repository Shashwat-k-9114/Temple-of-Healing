import { ARCH_PATH } from "@/components/art/motifs";

/** Arch-framed portrait; falls back to an original monogram when no photo is uploaded. */
export function ExpertPortrait({ name, photoUrl, className = "" }: { name: string; photoUrl?: string | null; className?: string }) {
  const initials = name
    .replace(/^Demo\s+/, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  const id = `p-${initials}-${name.length}`;
  return (
    <svg viewBox="0 0 100 140" className={className} role="img" aria-label={photoUrl ? `Photo of ${name}` : `${name} (no photo)`}>
      <defs>
        <clipPath id={id}>
          <path d={ARCH_PATH} />
        </clipPath>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e7dece" />
          <stop offset="1" stopColor="#d8cbb3" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${id})`}>
        {photoUrl ? (
          <image href={photoUrl} x="0" y="0" width="100" height="140" preserveAspectRatio="xMidYMid slice" />
        ) : (
          <>
            <rect width="100" height="140" fill={`url(#${id}-g)`} />
            <text x="50" y="92" textAnchor="middle" fontFamily="var(--font-display)" fontSize="30" fill="#344a3c" fillOpacity="0.75">
              {initials}
            </text>
          </>
        )}
      </g>
      <path d={ARCH_PATH} fill="none" stroke="#344a3c" strokeOpacity="0.25" strokeWidth="0.6" />
    </svg>
  );
}
