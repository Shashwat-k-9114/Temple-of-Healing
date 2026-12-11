import type { Metadata } from "next";
import { Container, Notice } from "@/components/ui/kit";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPolicy() {
  return (
    <Container width="text" className="pb-24 pt-10 md:pt-16">
      <p className="t-eyebrow">Policy · draft</p>
      <h1 className="t-title mt-3">Privacy at Temple of Healing</h1>
      <div className="mt-6"><Notice tone="caution">This is a plain-language summary of how the product is built to handle data. It has not yet been reviewed by a lawyer and is not a substitute for a formal privacy notice under India&apos;s Digital Personal Data Protection Act, 2023 and its rules.</Notice></div>
      <div className="prose-temple mt-10">
        <h2>What we treat as sensitive</h2>
        <p>Your journal, mood and energy check-ins, practice history, Temple Guide conversations and anything you tell an expert in a consultation are treated as sensitive wellbeing information.</p>
        <h2>Who can see it</h2>
        <ul><li>Your journal and check-ins: only you. No staff role includes permission to read them.</li><li>Temple Guide may read only journal entries you individually mark as shared, and only while journal access is switched on in your privacy settings.</li><li>Experts see only what you share through bookings with them.</li><li>Credential documents uploaded by experts are visible only to the expert and to verification staff; every view is logged.</li></ul>
        <h2>What we never do</h2>
        <ul><li>Sell personal information, or use wellbeing information for advertising.</li><li>Show journals, check-ins or Guide conversations in any public profile, feed or expert dashboard.</li><li>Sell verification to experts.</li></ul>
        <h2>Your controls</h2>
        <p>From <a href="/you/privacy">Privacy &amp; data</a> you can export your wellbeing data, delete Guide conversations, delete your entire journal, and switch Guide access and memory on or off. Deleting your account erases personal wellbeing data; records the law requires us to keep (such as invoices) are retained in anonymised form.</p>
        <h2>AI providers</h2>
        <p>When Temple Guide is enabled, the text you send — and any journal entries you explicitly share — is processed by the configured AI provider to generate a reply. Crisis detection runs on our own servers before anything is sent.</p>
        <p>The default provider is GroqCloud (Groq, Inc., United States), used on its free tier. Groq&apos;s services agreement says it does not use API inputs or outputs to train models, and it may keep them for up to 30 days only to troubleshoot reliability or investigate abuse; we switch that storage off in Groqwe ask that this storage be switched off (zero data retention)apos;s data controls (zero data retention). If Groq is unavailable, a paid provider configured by our administrators may answer instead. This section is a draft pending legal review.</p>
      </div>
    </Container>
  );
}
