import type { Metadata } from "next";
import { GuideAvatar } from "@/components/guide-avatar";
import { GUIDE_INTRO_DISCLAIMER, CENTRAL_DISCLAIMER } from "@content/schema/technique";

export const metadata: Metadata = {
  title: "About this guide",
  description: "What Temple of Healing is, where its content comes from, and what it is not.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <GuideAvatar variant="bust" className="h-20 w-20" />
      <h1 className="mt-6 font-display text-3xl text-ink-900">About this guide</h1>

      <div className="mt-6 space-y-4 text-ink-700">
        <p>
          Temple of Healing is an educational reference for 67 physical, mental, and emotional &amp; spiritual healing techniques practiced
          in India, drawn faithfully from a single source document (Alternative Healing Techniques Guide, Final — 67 techniques).
        </p>
        <p>{GUIDE_INTRO_DISCLAIMER}</p>
        <p className="font-medium text-ember-600">{CENTRAL_DISCLAIMER}</p>
        <p>
          The guided-discovery recommendation engine is a transparent, rules-based match against the goals and preferences you share — it
          never diagnoses a condition, never infers anything from a photo or voice sample, and never claims clinical proof for any
          technique.
        </p>
        <p>
          The elder figure who hosts this guide is a welcoming presence, not a doctor or spiritual authority. If something you&apos;re going
          through needs urgent attention, please contact a qualified professional or emergency services — this guide is not equipped for
          that.
        </p>
      </div>
    </div>
  );
}
