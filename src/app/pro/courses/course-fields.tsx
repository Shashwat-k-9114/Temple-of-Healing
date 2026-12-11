export function CourseFields({ c }: { c?: { title: string; subtitle: string; description: string; level: string; format: string; pricePaise: number } }) {
  return (
    <>
      <div><label className="label" htmlFor="title">Title</label><input id="title" name="title" required minLength={3} defaultValue={c?.title} className="field" /></div>
      <div><label className="label" htmlFor="subtitle">Subtitle</label><input id="subtitle" name="subtitle" required minLength={3} defaultValue={c?.subtitle} className="field" /></div>
      <div><label className="label" htmlFor="description">Description</label><textarea id="description" name="description" required minLength={20} defaultValue={c?.description} className="field" /></div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div><label className="label" htmlFor="level">Level</label><select id="level" name="level" defaultValue={c?.level ?? "beginner"} className="field"><option>beginner</option><option>intermediate</option><option>advanced</option></select></div>
        <div><label className="label" htmlFor="format">Format</label><select id="format" name="format" defaultValue={c?.format ?? "self_paced"} className="field"><option value="self_paced">Self-paced</option><option value="cohort">Cohort</option><option value="live">Live</option></select></div>
        <div><label className="label" htmlFor="priceRupees">Price (₹)</label><input id="priceRupees" name="priceRupees" type="number" min={0} step={50} defaultValue={(c?.pricePaise ?? 0) / 100} className="field" /></div>
      </div>
    </>
  );
}
