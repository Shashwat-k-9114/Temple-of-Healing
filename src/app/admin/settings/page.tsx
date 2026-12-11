import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { FLAG_DEFAULTS, SETTING_DEFAULTS } from "@/lib/platform/flags";
import { setFlag, setSetting, updateEmailTemplate, createIncident, resolveIncident } from "@/lib/actions/admin-ops";
import { DICTS } from "@/lib/i18n/dict";
import { AdminTitle } from "../ui";
import { ActionForm, ActionButton } from "../actions-ui";

export const metadata = { title: "Admin · Platform" };

export default async function AdminSettings() {
  await requirePagePermission("platform.settings");
  const [flags, settings, templates, incidents] = await Promise.all([prisma.featureFlag.findMany(), prisma.platformSetting.findMany(), prisma.emailTemplate.findMany(), prisma.incident.findMany({ orderBy: { createdAt: "desc" }, take: 20 })]);
  const flagVal = (k: string) => flags.find((f) => f.key === k)?.enabled ?? FLAG_DEFAULTS[k as keyof typeof FLAG_DEFAULTS].enabled;
  const settingVal = (k: string) => (settings.find((s) => s.key === k)?.value as number | undefined) ?? SETTING_DEFAULTS[k as keyof typeof SETTING_DEFAULTS];
  const enKeys = Object.keys(DICTS.en);
  const hiCoverage = enKeys.filter((k) => DICTS.hi[k as keyof typeof DICTS.hi]).length;
  return (
    <div className="space-y-12">
      <AdminTitle eyebrow="Platform" title="Flags, settings & incidents" />
      <section>
        <h2 className="t-heading">Feature flags</h2>
        <ul className="mt-4 divide-y hairline border-y hairline">
          {Object.entries(FLAG_DEFAULTS).map(([k, v]) => (
            <li key={k} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div><p className="font-mono text-sm">{k}</p><p className="text-xs text-[var(--atmo-muted)]">{v.description}</p></div>
              <ActionForm action={setFlag} success="Updated."><input type="hidden" name="key" value={k} /><input type="hidden" name="enabled" value={flagVal(k) ? "false" : "true"} /><button type="submit" className={`btn btn-sm ${flagVal(k) ? "btn-primary" : "btn-outline"}`}>{flagVal(k) ? "On" : "Off"}</button></ActionForm>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="t-heading">Operational settings</h2>
        <ul className="mt-4 space-y-2">
          {Object.keys(SETTING_DEFAULTS).map((k) => (
            <li key={k}><ActionForm action={setSetting} className="flex flex-wrap items-center gap-3" success="Saved."><input type="hidden" name="key" value={k} /><label className="w-72 font-mono text-sm" htmlFor={`s-${k}`}>{k}</label><input id={`s-${k}`} name="value" type="number" defaultValue={settingVal(k)} className="field !min-h-9 !w-40 !py-1" /><button type="submit" className="btn btn-outline btn-sm">Save</button></ActionForm></li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="t-heading">Email templates</h2>
        <p className="mt-1 text-sm text-[var(--atmo-muted)]">Sending requires EMAIL_SERVER. Templates are kept here so copy can change without a deployment.</p>
        <ul className="mt-4 space-y-3">{templates.map((t) => <li key={t.key} className="surface p-4"><ActionForm action={updateEmailTemplate} className="grid gap-2" success="Saved."><input type="hidden" name="key" value={t.key} /><p className="font-mono text-sm">{t.key}</p><input name="subject" defaultValue={t.subject} className="field" aria-label="Subject" /><textarea name="body" defaultValue={t.body} className="field font-mono text-xs" aria-label="Body" /><button type="submit" className="btn btn-outline btn-sm w-fit">Save</button></ActionForm></li>)}</ul>
      </section>
      <section>
        <h2 className="t-heading">Localisation</h2>
        <p className="mt-2 text-sm">Interface strings: English {enKeys.length}/{enKeys.length}, Hindi {hiCoverage}/{enKeys.length} (shell, onboarding and Today). Other surfaces fall back to English. Hindi copy requires native-speaker editorial review.</p>
      </section>
      <section>
        <h2 className="t-heading">Incidents</h2>
        <ul className="mt-4 space-y-2 text-sm">{incidents.map((i) => <li key={i.id} className="flex flex-wrap items-center gap-3"><span className="badge">{i.severity.toLowerCase()}</span>{i.title} <span className="text-[var(--atmo-muted)]">{i.createdAt.toLocaleString("en-IN")} · {i.status}</span>{i.status !== "resolved" && <ActionButton action={resolveIncident.bind(null, i.id)} label="Resolve" />}</li>)}</ul>
        <ActionForm action={createIncident} className="mt-4 flex flex-wrap gap-2" success="Logged."><input name="title" required placeholder="What happened" className="field max-w-md" aria-label="Title" /><select name="severity" className="field !w-36" aria-label="Severity"><option>LOW</option><option>MEDIUM</option><option>HIGH</option><option>CRITICAL</option></select><input name="notes" placeholder="Notes" className="field max-w-xs" aria-label="Notes" /><button type="submit" className="btn btn-outline">Log incident</button></ActionForm>
      </section>
    </div>
  );
}
