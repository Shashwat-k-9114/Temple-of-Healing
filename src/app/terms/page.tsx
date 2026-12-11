import type { Metadata } from "next";
import { Container, Notice } from "@/components/ui/kit";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <Container width="text" className="pb-24 pt-10 md:pt-16">
      <p className="t-eyebrow">Terms · draft</p>
      <h1 className="t-title mt-3">Using Temple of Healing</h1>
      <div className="mt-6"><Notice tone="caution">Draft terms for review by qualified legal counsel before launch. Not legally binding in their current form.</Notice></div>
      <div className="prose-temple mt-10">
        <h2>Not medical care</h2>
        <p>Temple of Healing provides education and wellbeing practices. It does not diagnose, treat or cure any condition, and nothing here replaces advice from a qualified health professional. Never stop or change prescribed treatment without speaking to your doctor. In an emergency in India, call 112.</p>
        <h2>Consultations</h2>
        <p>Consultations are provided by independent professionals. We verify submitted credentials before a profile goes live, but professionals are responsible for their own practice. Cancellations more than 24 hours before a consultation are refunded in full; cancellations by the professional are always refunded.</p>
        <h2>Professionals</h2>
        <ul><li>Profiles must be truthful. Claims of cures, guaranteed outcomes, or advice to abandon medical treatment are not permitted.</li><li>Verification is free and cannot be bought or upgraded through any plan.</li><li>Percentage commissions are not applied to regulated healthcare consultations unless permitted under applicable professional rules.</li></ul>
        <h2>Community</h2>
        <p>Share experience, not prescriptions. Posts promoting cures, harmful practices or harassment are held or removed by moderators, and every decision can be appealed.</p>
        <h2>Certificates</h2>
        <p>Academy certificates confirm completion of a course. They are not accredited, professional, clinical or medical qualifications.</p>
      </div>
    </Container>
  );
}
