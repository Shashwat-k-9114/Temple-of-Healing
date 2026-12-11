"use client";

import { useState, useTransition } from "react";
import { createDistributionVariant, approveVariant } from "@/lib/actions/content";

const CHANNELS: Record<string, string[]> = { instagram: ["reel", "carousel", "post", "story"], youtube: ["video"], youtube_shorts: ["short"], spotify: ["episode"], linkedin: ["post", "article", "carousel"], pinterest: ["pin"], whatsapp: ["status", "channel post"], x: ["post", "thread"] };

export function DistributionForm({ contentId, title, summary, campaigns }: { contentId: string; title: string; summary: string; campaigns: { id: string; name: string }[] }) {
  const [channel, setChannel] = useState("instagram");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <form action={(fd) => start(async () => { try { await createDistributionVariant(fd); setMsg("Variant saved."); } catch (e) { setMsg((e as Error).message); } })} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="contentId" value={contentId} />
      <div><label className="label" htmlFor="channel">Channel</label><select id="channel" name="channel" value={channel} onChange={(e) => setChannel(e.target.value)} className="field">{Object.keys(CHANNELS).map((c) => <option key={c} value={c}>{c.replace("_", " ")}</option>)}</select></div>
      <div><label className="label" htmlFor="format">Format</label><select id="format" name="format" className="field">{CHANNELS[channel].map((f) => <option key={f}>{f}</option>)}</select></div>
      <div className="sm:col-span-2"><label className="label" htmlFor="caption">Caption</label><textarea id="caption" name="caption" required maxLength={3000} defaultValue={`${title}\n\n${summary}`} className="field" /></div>
      <div><label className="label" htmlFor="hashtags">Hashtags</label><input id="hashtags" name="hashtags" placeholder="#wellbeing #meditation" className="field" /></div>
      <div><label className="label" htmlFor="scheduledFor">Schedule (optional)</label><input id="scheduledFor" name="scheduledFor" type="datetime-local" className="field" /></div>
      {campaigns.length > 0 && <div><label className="label" htmlFor="campaignId">Campaign</label><select id="campaignId" name="campaignId" className="field"><option value="">None</option>{campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>}
      <div className="flex items-end gap-3 sm:col-span-2"><button type="submit" className="btn btn-primary" disabled={pending}>Save variant</button>{msg && <span role="status" className="text-sm">{msg}</span>}</div>
    </form>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className="btn btn-outline btn-sm" onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}>{done ? "Copied" : "Copy post"}</button>;
}

export function ApproveVariant({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return <button type="button" className="btn btn-quiet btn-sm" disabled={pending} onClick={() => start(() => approveVariant(id))}>Approve</button>;
}
