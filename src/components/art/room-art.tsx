/**
 * Original generative scenes for each Sanctuary room. Each is built from the
 * same arch + water vocabulary so the rooms feel like one building, while
 * light, palette and one signature element distinguish them.
 */
import { ARCH_PATH } from "@/components/art/motifs";

export const ROOM_PALETTES: Record<string, { sky: [string, string]; ink: string; glow: string; dark: boolean }> = {
  stillness: { sky: ["#2a3a30", "#151e19"], ink: "#c3ab7d", glow: "#c3ab7d", dark: true },
  release: { sky: ["#dfe5dc", "#f3eee4"], ink: "#344a3c", glow: "#8fa79a", dark: false },
  rest: { sky: ["#1d2a33", "#10161a"], ink: "#d9cda9", glow: "#7c8fa3", dark: true },
  renewal: { sky: ["#f0d9b8", "#f7f0e4"], ink: "#8a5a42", glow: "#e2a86b", dark: false },
  within: { sky: ["#3b2f2a", "#1a1613"], ink: "#ddcda9", glow: "#ad8067", dark: true },
  reflection: { sky: ["#e6ded0", "#f5f1ea"], ink: "#4a3f33", glow: "#c3ab7d", dark: false },
  balance: { sky: ["#c9d3c4", "#eef0e8"], ink: "#24362b", glow: "#5f7b66", dark: false },
};

function Signature({ atmosphere, ink, glow }: { atmosphere: string; ink: string; glow: string }) {
  switch (atmosphere) {
    case "stillness":
      return (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <path key={i} d={ARCH_PATH} transform={`translate(${50 - (100 - i * 18) / 2} ${30 + i * 16}) scale(${(100 - i * 18) / 100} ${(140 - i * 22) / 140})`} fill="none" stroke={ink} strokeOpacity={0.5 - i * 0.1} strokeWidth="0.6" />
          ))}
          <circle cx="50" cy="96" r="3" fill={glow} />
          <circle cx="50" cy="96" r="12" fill={glow} fillOpacity="0.12" />
        </g>
      );
    case "release":
      return (
        <g>
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} d={`M-5 ${70 + i * 7} Q25 ${66 + i * 7} 50 ${70 + i * 7} T105 ${70 + i * 7}`} fill="none" stroke={ink} strokeOpacity={0.12 + i * 0.05} strokeWidth="0.6" />
          ))}
          <ellipse cx="50" cy="60" rx="10" ry="2" fill={glow} fillOpacity="0.35" />
          <path d="M50 18 V58" stroke={ink} strokeOpacity="0.25" strokeWidth="0.5" strokeDasharray="1 2.5" />
        </g>
      );
    case "rest":
      return (
        <g>
          {[
            [22, 40],
            [70, 30],
            [80, 58],
            [33, 66],
            [60, 50],
            [15, 84],
            [86, 88],
            [45, 28],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 0.9 : 0.5} fill={ink} fillOpacity="0.8" />
          ))}
          <circle cx="62" cy="44" r="9" fill={ink} fillOpacity="0.9" />
          <circle cx="66.5" cy="41" r="8.5" fill="#1a242a" />
          <path d="M0 118 Q50 108 100 118 V140 H0 Z" fill="#0c1114" fillOpacity="0.6" />
        </g>
      );
    case "renewal":
      return (
        <g>
          {Array.from({ length: 11 }, (_, i) => {
            const a = Math.PI + (i / 10) * Math.PI;
            return <line key={i} x1="50" y1="108" x2={50 + Math.cos(a) * 80} y2={108 + Math.sin(a) * 80} stroke={glow} strokeOpacity="0.35" strokeWidth="0.5" />;
          })}
          <circle cx="50" cy="108" r="16" fill={glow} fillOpacity="0.55" />
          <circle cx="50" cy="108" r="28" fill={glow} fillOpacity="0.15" />
          <rect x="0" y="108" width="100" height="32" fill="#f7f0e4" />
          <line x1="8" x2="92" y1="108" y2="108" stroke={ink} strokeOpacity="0.4" strokeWidth="0.6" />
        </g>
      );
    case "within":
      return (
        <g>
          {[30, 22, 15, 9].map((r, i) => (
            <circle key={i} cx="50" cy="80" r={r} fill="none" stroke={ink} strokeOpacity={0.15 + i * 0.12} strokeWidth="0.6" />
          ))}
          <circle cx="50" cy="80" r="2.6" fill={glow} />
          <path d="M50 44 L52 78 L50 80 L48 78 Z" fill={ink} fillOpacity="0.2" />
        </g>
      );
    case "reflection":
      return (
        <g>
          <path d={ARCH_PATH} transform="translate(30 30) scale(0.4 0.42)" fill="none" stroke={ink} strokeOpacity="0.55" strokeWidth="1.4" />
          <line x1="6" x2="94" y1="90" y2="90" stroke={ink} strokeOpacity="0.5" strokeWidth="0.6" />
          <g transform="translate(0 180) scale(1 -1)">
            <path d={ARCH_PATH} transform="translate(30 30) scale(0.4 0.42)" fill="none" stroke={ink} strokeOpacity="0.18" strokeWidth="1.4" strokeDasharray="2 2" />
          </g>
          {[96, 102, 108].map((y, i) => (
            <line key={y} x1={20 + i * 6} x2={80 - i * 6} y1={y} y2={y} stroke={ink} strokeOpacity={0.18} strokeWidth="0.5" />
          ))}
        </g>
      );
    case "balance":
    default:
      return (
        <g>
          {Array.from({ length: 13 }, (_, i) => {
            const x = 6 + i * 7.4;
            const h = 50 + ((i * 37) % 30);
            return <line key={i} x1={x} x2={x} y1={140} y2={140 - h} stroke={ink} strokeOpacity={0.12 + ((i * 13) % 5) * 0.06} strokeWidth={0.6 + ((i * 7) % 3) * 0.4} />;
          })}
          <path d="M0 124 Q50 116 100 124 V140 H0 Z" fill={ink} fillOpacity="0.08" />
          <circle cx="50" cy="44" r="6" fill={glow} fillOpacity="0.4" />
        </g>
      );
  }
}

export function RoomArt({ atmosphere, className = "", framed = true }: { atmosphere: string; className?: string; framed?: boolean }) {
  const p = ROOM_PALETTES[atmosphere] ?? ROOM_PALETTES.stillness;
  const id = `room-${atmosphere}`;
  return (
    <svg viewBox="0 0 100 140" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.sky[0]} />
          <stop offset="1" stopColor={p.sky[1]} />
        </linearGradient>
        <clipPath id={`${id}-clip`}>{framed ? <path d={ARCH_PATH} /> : <rect width="100" height="140" />}</clipPath>
      </defs>
      <g clipPath={`url(#${id}-clip)`}>
        <rect width="100" height="140" fill={`url(#${id}-sky)`} />
        <Signature atmosphere={atmosphere} ink={p.ink} glow={p.glow} />
      </g>
      {framed && <path d={ARCH_PATH} fill="none" stroke={p.ink} strokeOpacity="0.3" strokeWidth="0.5" />}
    </svg>
  );
}
