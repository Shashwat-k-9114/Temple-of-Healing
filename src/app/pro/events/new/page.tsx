import { createEvent } from "@/lib/actions/events";
import { requireExpert } from "../../lib";

export const metadata = { title: "New event" };

export default async function NewEvent() {
  await requireExpert();
  return (
    <div className="max-w-2xl">
      <p className="t-eyebrow">Events</p>
      <h1 className="t-title mt-2">New event</h1>
      <form action={createEvent} className="mt-8 space-y-5">
        <div><label className="label" htmlFor="title">Title</label><input id="title" name="title" required minLength={3} className="field" /></div>
        <div><label className="label" htmlFor="summary">Summary</label><input id="summary" name="summary" required minLength={10} maxLength={300} className="field" /></div>
        <div><label className="label" htmlFor="description">Description</label><textarea id="description" name="description" required minLength={20} className="field" /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="kind">Type</label><select id="kind" name="kind" className="field"><option value="workshop">Workshop</option><option value="masterclass">Masterclass</option><option value="group_meditation">Group meditation</option><option value="yoga">Yoga</option><option value="webinar">Webinar</option><option value="discussion">Discussion</option><option value="retreat">Retreat</option></select></div>
          <div><label className="label" htmlFor="format">Format</label><select id="format" name="format" className="field"><option value="ONLINE">Online</option><option value="IN_PERSON">In person</option><option value="HYBRID">Hybrid</option></select></div>
          <div><label className="label" htmlFor="startsAt">Starts (IST)</label><input id="startsAt" name="startsAt" type="datetime-local" required className="field" /></div>
          <div><label className="label" htmlFor="durationMin">Duration (minutes)</label><input id="durationMin" name="durationMin" type="number" min={15} defaultValue={60} className="field" /></div>
          <div><label className="label" htmlFor="capacity">Capacity</label><input id="capacity" name="capacity" type="number" min={1} defaultValue={30} className="field" /></div>
          <div><label className="label" htmlFor="priceRupees">Price (₹)</label><input id="priceRupees" name="priceRupees" type="number" min={0} step={50} defaultValue={0} className="field" /></div>
          <div><label className="label" htmlFor="venue">Venue (in person)</label><input id="venue" name="venue" className="field" /></div>
          <div><label className="label" htmlFor="city">City</label><input id="city" name="city" className="field" /></div>
        </div>
        <p className="hint">New events are reviewed by our events team before they&apos;re listed.</p>
        <button type="submit" className="btn btn-primary">Create event</button>
      </form>
    </div>
  );
}
