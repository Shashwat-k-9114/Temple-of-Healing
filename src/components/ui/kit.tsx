import Link from "next/link";
import type { ReactNode } from "react";
import { RoomArt } from "@/components/art/room-art";
import { IconArrow, IconLock, IconShield } from "@/components/ui/icons";

export function PageHeader({ eyebrow, title, lede, children, align = "left" }: { eyebrow?: string; title: ReactNode; lede?: ReactNode; children?: ReactNode; align?: "left" | "center" }) {
  return (
    <header className={`rise ${align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-3xl"}`}>
      {eyebrow && <p className="t-eyebrow">{eyebrow}</p>}
      <h1 className="t-title mt-3">{title}</h1>
      {lede && <p className="t-lede mt-4">{lede}</p>}
      {children && <div className={`mt-6 flex flex-wrap gap-3 ${align === "center" ? "justify-center" : ""}`}>{children}</div>}
    </header>
  );
}

export function Container({ children, className = "", width = "wide" }: { children: ReactNode; className?: string; width?: "wide" | "narrow" | "text" }) {
  const w = width === "narrow" ? "max-w-4xl" : width === "text" ? "max-w-2xl" : "max-w-7xl";
  return <div className={`mx-auto ${w} px-4 sm:px-6 ${className}`}>{children}</div>;
}

export function Section({ title, eyebrow, href, linkLabel = "View all", children, className = "" }: { title: string; eyebrow?: string; href?: string; linkLabel?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`mt-14 ${className}`}>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          {eyebrow && <p className="t-eyebrow">{eyebrow}</p>}
          <h2 className="t-heading mt-1">{title}</h2>
        </div>
        {href && (
          <Link href={href} className="group inline-flex shrink-0 items-center gap-1.5 text-sm text-[var(--atmo-muted)] hover:text-[var(--atmo-ink)]">
            {linkLabel}
            <IconArrow size={16} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export const EVIDENCE_META: Record<string, { label: string; short: string; tone: string; description: string }> = {
  ESTABLISHED: { label: "Research-supported for specific uses", short: "Research-supported", tone: "#2f5d45", description: "A reasonable body of good-quality research supports this for particular purposes — not for everything, and never as a replacement for medical care." },
  EMERGING: { label: "Emerging evidence", short: "Emerging", tone: "#4f6b3a", description: "Early research looks promising, but studies are few, small or not yet replicated." },
  INCONCLUSIVE: { label: "Inconclusive evidence", short: "Inconclusive", tone: "#7a6236", description: "Studied, but with mixed results or significant limitations." },
  TRADITIONAL: { label: "Traditional practice", short: "Traditional", tone: "#8a5a42", description: "Described by its tradition and practitioners; not clinically established. Our default until reviewed." },
  UNSUPPORTED: { label: "Therapeutic claims not supported", short: "Claims unsupported", tone: "#9a3b2a", description: "Research has examined specific health claims and not supported them. Do not rely on it for health outcomes." },
};

export function EvidenceBadge({ level, supervision }: { level: string; supervision?: boolean }) {
  const m = EVIDENCE_META[level] ?? EVIDENCE_META.TRADITIONAL;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="badge" style={{ color: m.tone, borderColor: `color-mix(in oklab, ${m.tone} 40%, transparent)` }} title={m.description}>
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.tone }} aria-hidden="true" />
        {m.short}
      </span>
      {supervision && (
        <span className="badge" title="Undertake only with a qualified practitioner.">
          <IconShield size={13} /> Practitioner required
        </span>
      )}
    </span>
  );
}

export function PracticeTile({
  href,
  title,
  minutes,
  kind,
  atmosphere,
  premium,
  locked,
  compact = false,
}: {
  href: string;
  title: string;
  minutes: number;
  kind: string;
  atmosphere: string;
  premium?: boolean;
  locked?: boolean;
  compact?: boolean;
}) {
  return (
    <Link href={href} className="group block focus-visible:outline-offset-4">
      <div className={`relative overflow-hidden ${compact ? "aspect-[5/6]" : "aspect-[5/7]"}`}>
        <RoomArt atmosphere={atmosphere} className="h-full w-full transition-transform duration-[900ms] ease-[var(--ease-out)] group-hover:scale-[1.02]" />
        {premium && (
          <span className="absolute left-1/2 top-[18%] -translate-x-1/2 rounded-full bg-[var(--stillness)]/70 px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-[var(--brass)] backdrop-blur">
            {locked ? (
              <span className="inline-flex items-center gap-1">
                <IconLock size={11} /> Plus
              </span>
            ) : (
              "Plus"
            )}
          </span>
        )}
      </div>
      <div className="mt-3 px-1">
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-[var(--atmo-muted)]">
          {kind.toLowerCase()} · {minutes} min
        </p>
        <h3 className="mt-1 font-display text-lg leading-snug group-hover:underline group-hover:decoration-[var(--brass)] group-hover:underline-offset-4">{title}</h3>
      </div>
    </Link>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="surface-quiet flex flex-col items-center px-6 py-12 text-center">
      <svg width="56" height="40" viewBox="0 0 56 40" aria-hidden="true" className="text-[var(--brass)]">
        <path d="M8 38V20C8 10 17 3 28 1c11 2 20 9 20 19v18" fill="none" stroke="currentColor" strokeWidth="1" />
        <path d="M2 38h52" stroke="currentColor" strokeWidth="1" />
        <circle cx="28" cy="24" r="2" fill="currentColor" />
      </svg>
      <h3 className="mt-4 font-display text-xl">{title}</h3>
      {body && <p className="mt-2 max-w-md text-sm text-[var(--atmo-muted)]">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Notice({ tone = "info", title, headingLevel, children }: { tone?: "info" | "caution" | "demo" | "danger"; title?: string; headingLevel?: 2 | 3; children: ReactNode }) {
  const TitleTag = headingLevel ? (`h${headingLevel}` as const) : "p";
  const tones = {
    info: "border-[var(--line-strong)]",
    caution: "border-[color-mix(in_oklab,var(--earth)_55%,transparent)] bg-[color-mix(in_oklab,var(--earth)_7%,transparent)]",
    demo: "border-dashed border-[color-mix(in_oklab,var(--brass-text)_55%,transparent)] bg-[color-mix(in_oklab,var(--brass)_10%,transparent)]",
    danger: "border-[color-mix(in_oklab,var(--danger)_55%,transparent)] bg-[color-mix(in_oklab,var(--danger)_6%,transparent)]",
  } as const;
  return (
    <div role={tone === "danger" ? "alert" : "note"} className={`rounded-[var(--radius-md)] border px-4 py-3 text-sm leading-relaxed ${tones[tone]}`}>
      {title && <TitleTag className="mb-1 font-semibold">{title}</TitleTag>}
      <div className="text-[var(--atmo-ink)]/90">{children}</div>
    </div>
  );
}

export function DemoBadge({ label = "Demonstration" }: { label?: string }) {
  return (
    <span className="badge border-dashed" style={{ color: "var(--brass-text)" }} title="Demonstration record — not a real person, event or product.">
      {label}
    </span>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="surface p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--atmo-muted)]">{label}</p>
      <p className="mt-2 font-display text-3xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-[var(--atmo-muted)]">{hint}</p>}
    </div>
  );
}
