export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

export function uniqueSlugs(names: { sourceSequence: number; name: string }[]): Map<number, string> {
  const seen = new Map<string, number>();
  const result = new Map<number, string>();
  for (const { sourceSequence, name } of names) {
    const base = slugify(name);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    const slug = count === 0 ? base : `${base}-${sourceSequence}`;
    result.set(sourceSequence, slug);
  }
  return result;
}
