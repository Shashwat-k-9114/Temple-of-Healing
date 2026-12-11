import type { Metadata } from "next";
import { REASONS, APPROACHES } from "@/lib/today/prefs";
import { getLang } from "@/lib/i18n/server";
import { OnboardingFlow } from "./onboarding-flow";

export const metadata: Metadata = { title: "Begin" };

export default async function OnboardingPage() {
  const lang = await getLang();
  return <OnboardingFlow reasons={REASONS} approaches={APPROACHES} initialLang={lang} />;
}
