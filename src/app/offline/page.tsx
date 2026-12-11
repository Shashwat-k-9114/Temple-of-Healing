import { Mark } from "@/components/art/motifs";

export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <div className="mx-auto max-w-md px-6 py-24 text-center">
      <Mark size={40} className="mx-auto text-[var(--atmo-accent)]" />
      <h1 className="t-title mt-8">You&apos;re offline.</h1>
      <p className="t-lede mt-4">Practices you&apos;ve opened before are still available. Everything else will return when your connection does.</p>
      <p className="mt-8 text-sm text-[var(--atmo-muted)]">In the meantime: breathe in for four, out for six. Five times.</p>
    </div>
  );
}
