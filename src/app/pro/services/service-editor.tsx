"use client";

import { useState, useTransition } from "react";
import { saveService, toggleService } from "@/lib/actions/experts";

export function ServiceEditor({ service }: { service?: { id: string; title: string; description: string; format: string; durationMin: number; priceRupees: number; bufferMin: number } }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <form
      action={(fd) =>
        start(async () => {
          try {
            await saveService(fd);
            setMsg("Saved.");
          } catch {
            setMsg("Please check the fields: title 3+ characters, description 10+, duration 15–240 minutes.");
          }
        })
      }
      className="grid gap-4 sm:grid-cols-2"
    >
      {service && <input type="hidden" name="id" value={service.id} />}
      <div className="sm:col-span-2">
        <label className="label" htmlFor={`t-${service?.id ?? "new"}`}>Title</label>
        <input id={`t-${service?.id ?? "new"}`} name="title" required defaultValue={service?.title} className="field" />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor={`d-${service?.id ?? "new"}`}>Description</label>
        <textarea id={`d-${service?.id ?? "new"}`} name="description" required defaultValue={service?.description} className="field !min-h-24" />
      </div>
      <div>
        <label className="label" htmlFor={`f-${service?.id ?? "new"}`}>Format</label>
        <select id={`f-${service?.id ?? "new"}`} name="format" defaultValue={service?.format ?? "VIDEO"} className="field">
          <option value="VIDEO">Video</option>
          <option value="IN_PERSON">In person</option>
          <option value="PHONE">Phone</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor={`m-${service?.id ?? "new"}`}>Duration (minutes)</label>
        <input id={`m-${service?.id ?? "new"}`} name="durationMin" type="number" min={15} max={240} step={5} required defaultValue={service?.durationMin ?? 50} className="field" />
      </div>
      <div>
        <label className="label" htmlFor={`p-${service?.id ?? "new"}`}>Price (₹)</label>
        <input id={`p-${service?.id ?? "new"}`} name="priceRupees" type="number" min={0} step={50} required defaultValue={service?.priceRupees ?? 1000} className="field" />
      </div>
      <div>
        <label className="label" htmlFor={`b-${service?.id ?? "new"}`}>Buffer after (minutes)</label>
        <input id={`b-${service?.id ?? "new"}`} name="bufferMin" type="number" min={0} max={60} defaultValue={service?.bufferMin ?? 10} className="field" />
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>{service ? "Save" : "Add service"}</button>
        {msg && <span role="status" className="text-sm">{msg}</span>}
      </div>
    </form>
  );
}

export function ServiceToggle({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className="btn btn-outline btn-sm" disabled={pending} onClick={() => start(() => toggleService(id))}>
      {active ? "Pause" : "Resume"}
    </button>
  );
}
