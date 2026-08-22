import type { Metadata } from "next";
import { GuideAvatar } from "@/components/guide-avatar";

export const metadata: Metadata = { title: "Check your email" };

export default function VerifyRequestPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center">
      <GuideAvatar variant="bust" className="h-24 w-24" />
      <h1 className="mt-6 font-display text-3xl text-ink-900">Check your email</h1>
      <p className="mt-2 text-ink-500">
        A sign-in link has been sent. If no email service is configured for this deployment, the link was printed to the server console
        instead — check your terminal.
      </p>
    </div>
  );
}
