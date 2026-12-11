import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { Mark } from "@/components/art/motifs";
import { LanguageSwitch } from "@/components/shell/language-switch";

export async function AppFooter() {
  const { t, lang } = await getT();
  const cols = [
    { title: "Practice", links: [["/today", t("nav.today")], ["/sanctuary", t("nav.sanctuary")], ["/journeys", t("nav.journeys")], ["/journal", t("nav.journal")]] },
    { title: "Learn", links: [["/library", t("nav.wisdom")], ["/studios", t("nav.studios")], ["/academy", t("nav.academy")], ["/studios/how-we-classify-evidence", "How we classify evidence"]] },
    { title: "Connect", links: [["/experts", t("nav.experts")], ["/experiences", t("nav.experiences")], ["/commons", t("nav.commons")], ["/guide", t("nav.guide")]] },
    { title: "Temple", links: [["/about", "About"], ["/membership", t("nav.membership")], ["/pro/apply", t("nav.forPros")], ["/support", "Support"], ["/privacy", "Privacy"], ["/terms", "Terms"]] },
  ];
  return (
    <footer className="relative z-10 mt-24 border-t hairline">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.2fr_repeat(4,1fr)]">
          <div>
            <Mark size={34} className="text-[var(--atmo-accent)]" />
            <p className="mt-4 font-display text-2xl leading-snug">
              Temple of Healing
              <br />
              <span className="italic text-[var(--atmo-muted)]">{t("brand.tagline")}</span>
            </p>
            <div className="mt-6">
              <LanguageSwitch current={lang} label={t("common.language")} />
            </div>
          </div>
          {cols.map((c) => (
            <div key={c.title}>
              <h2 className="t-eyebrow">{c.title}</h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                {c.links.map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} className="text-[var(--atmo-muted)] hover:text-[var(--atmo-ink)]">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-14 max-w-3xl border-t hairline pt-6 text-xs leading-relaxed text-[var(--atmo-muted)]">{t("footer.disclaimer")}</p>
      </div>
    </footer>
  );
}
