"use client";

import { useState, useTransition } from "react";
import { addCredential, removeCredential, submitForVerification, uploadExpertPhoto } from "@/lib/actions/experts";

interface Cred {
  id: string;
  type: string;
  title: string;
  issuer: string;
  registrationNumber: string | null;
  issuedYear: number | null;
  status: string;
  reviewNotes: string | null;
  hasDocument: boolean;
}

function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      setError(null);
      try {
        await fn();
      } catch (e) {
        setError((e as Error).message || "Something went wrong.");
      }
    });
  return { pending, error, run };
}

export function CredentialsPanel({ credentials, kind, uploadsEnabled }: { credentials: Cred[]; kind: string; uploadsEnabled: boolean }) {
  const { pending, error, run } = useAction();
  return (
    <div>
      {credentials.length > 0 && (
        <ul className="divide-y hairline border-y hairline">
          {credentials.map((c) => (
            <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div>
                <p className="font-medium">{c.title}</p>
                <p className="text-sm text-[var(--atmo-muted)]">
                  {c.type} · {c.issuer}
                  {c.issuedYear ? ` · ${c.issuedYear}` : ""}
                  {c.registrationNumber ? ` · ${c.registrationNumber}` : ""}
                  {c.hasDocument ? " · document attached (private)" : ""}
                </p>
                {c.reviewNotes && <p className="mt-1 text-sm">Reviewer: {c.reviewNotes}</p>}
              </div>
              <div className="flex items-center gap-2">
                <span className="badge capitalize">{c.status.toLowerCase()}</span>
                <button type="button" className="btn btn-quiet btn-sm" disabled={pending} onClick={() => run(() => removeCredential(c.id))}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form action={(fd) => run(() => addCredential(fd))} className="surface mt-6 grid gap-4 p-5 sm:grid-cols-2">
        <p className="font-medium sm:col-span-2">Add a credential</p>
        <div>
          <label htmlFor="c-type" className="label">Type</label>
          <select id="c-type" name="type" className="field" defaultValue={kind === "REGULATED_CLINICAL" ? "registration" : "certification"}>
            <option value="registration">Professional registration</option>
            <option value="license">Licence</option>
            <option value="degree">Degree</option>
            <option value="certification">Certification</option>
            <option value="identity">Identity document</option>
          </select>
        </div>
        <div>
          <label htmlFor="c-title" className="label">Title</label>
          <input id="c-title" name="title" required className="field" placeholder="e.g. M.Phil Clinical Psychology" />
        </div>
        <div>
          <label htmlFor="c-issuer" className="label">Issuing body</label>
          <input id="c-issuer" name="issuer" required className="field" placeholder="e.g. Rehabilitation Council of India" />
        </div>
        <div>
          <label htmlFor="c-reg" className="label">Registration / certificate number</label>
          <input id="c-reg" name="registrationNumber" className="field" />
        </div>
        <div>
          <label htmlFor="c-year" className="label">Year</label>
          <input id="c-year" name="issuedYear" type="number" min={1950} max={2100} className="field" />
        </div>
        <div>
          <label htmlFor="c-doc" className="label">Document (PDF or image, private)</label>
          {uploadsEnabled ? <input id="c-doc" name="document" type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="block max-w-full text-sm" /> : <p className="text-sm text-[var(--atmo-muted)]">Uploads unavailable on this deployment.</p>}
          <p className="hint">Visible only to you and the verification team. Every view is logged.</p>
        </div>
        <div className="sm:col-span-2">
          <button type="submit" disabled={pending} className="btn btn-outline">Add credential</button>
        </div>
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-[var(--danger)]">{error}</p>}
    </div>
  );
}

export function SubmitForReview() {
  const { pending, error, run } = useAction();
  return (
    <div>
      <button type="button" className="btn btn-primary" disabled={pending} onClick={() => run(submitForVerification)}>
        Submit for verification
      </button>
      {error && <p role="alert" className="mt-3 text-sm text-[var(--danger)]">{error}</p>}
    </div>
  );
}

export function PhotoUpload({ enabled }: { enabled: boolean }) {
  const { pending, error, run } = useAction();
  if (!enabled) return <p className="text-sm text-[var(--atmo-muted)]">Photo uploads are unavailable on this deployment.</p>;
  return (
    <form action={(fd) => run(() => uploadExpertPhoto(fd))} className="flex flex-wrap items-end gap-3">
      <div>
        <label htmlFor="photo" className="label">Portrait photo</label>
        <input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="block max-w-full text-sm" />
      </div>
      <button type="submit" className="btn btn-outline btn-sm" disabled={pending}>Upload</button>
      {error && <p role="alert" className="w-full text-sm text-[var(--danger)]">{error}</p>}
    </form>
  );
}
