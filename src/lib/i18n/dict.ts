/**
 * Interface strings for the shell and primary consumer journeys.
 * English and Hindi are complete for these surfaces; other surfaces fall back
 * to English until translated (tracked in README → Localisation).
 * Hindi strings were drafted for this product and should be reviewed by a
 * native-speaking editor before launch.
 */
export const LANGS = ["en", "hi"] as const;
export type Lang = (typeof LANGS)[number];

const en = {
  "brand.tagline": "Return to yourself.",
  "nav.today": "Today",
  "nav.sanctuary": "Sanctuary",
  "nav.wisdom": "Wisdom",
  "nav.guide": "Guide",
  "nav.discover": "Discover",
  "nav.you": "You",
  "nav.journeys": "Journeys",
  "nav.experts": "Experts",
  "nav.studios": "Studios",
  "nav.academy": "Academy",
  "nav.experiences": "Experiences",
  "nav.commons": "Commons",
  "nav.journal": "Journal",
  "nav.signIn": "Sign in",
  "nav.signOut": "Sign out",
  "nav.membership": "Membership",
  "nav.forPros": "For professionals",
  "nav.admin": "Admin",
  "nav.notifications": "Notifications",
  "nav.search": "Search",
  "greeting.morning": "Good morning",
  "greeting.afternoon": "Good afternoon",
  "greeting.evening": "Good evening",
  "greeting.night": "Still awake",
  "today.checkin.title": "How are you arriving?",
  "today.checkin.optional": "Optional, private, and only ever yours.",
  "today.checkin.mood": "Mood",
  "today.checkin.energy": "Energy",
  "today.checkin.save": "Note it",
  "today.ritual": "Today's ritual",
  "today.continue": "Continue",
  "today.forYou": "Chosen for you",
  "today.reflect": "A question to carry",
  "today.begin": "Begin",
  "today.minutes": "min",
  "onboarding.skip": "Skip for now",
  "onboarding.next": "Continue",
  "onboarding.back": "Back",
  "onboarding.finish": "Enter the temple",
  "common.free": "Free",
  "common.premium": "Plus",
  "common.save": "Save",
  "common.saved": "Saved",
  "common.cancel": "Cancel",
  "common.viewAll": "View all",
  "common.language": "Language",
  "footer.disclaimer": "Temple of Healing offers education and wellbeing practices. It is not a medical service and does not diagnose or treat any condition. In an emergency in India, call 112. For mental-health support, Tele-MANAS: 14416 (free, 24×7).",
} as const;

export type DictKey = keyof typeof en;

const hi: Record<DictKey, string> = {
  "brand.tagline": "स्वयं की ओर लौटें।",
  "nav.today": "आज",
  "nav.sanctuary": "शांति-स्थल",
  "nav.wisdom": "ज्ञान",
  "nav.guide": "मार्गदर्शक",
  "nav.discover": "खोजें",
  "nav.you": "आप",
  "nav.journeys": "यात्राएँ",
  "nav.experts": "विशेषज्ञ",
  "nav.studios": "स्टूडियो",
  "nav.academy": "अकादमी",
  "nav.experiences": "कार्यक्रम",
  "nav.commons": "समुदाय",
  "nav.journal": "डायरी",
  "nav.signIn": "साइन इन",
  "nav.signOut": "साइन आउट",
  "nav.membership": "सदस्यता",
  "nav.forPros": "विशेषज्ञों के लिए",
  "nav.admin": "प्रशासन",
  "nav.notifications": "सूचनाएँ",
  "nav.search": "खोज",
  "greeting.morning": "सुप्रभात",
  "greeting.afternoon": "नमस्कार",
  "greeting.evening": "शुभ संध्या",
  "greeting.night": "अभी भी जाग रहे हैं",
  "today.checkin.title": "आज आप कैसा महसूस कर रहे हैं?",
  "today.checkin.optional": "वैकल्पिक, निजी, और केवल आपका।",
  "today.checkin.mood": "मन",
  "today.checkin.energy": "ऊर्जा",
  "today.checkin.save": "दर्ज करें",
  "today.ritual": "आज का अभ्यास",
  "today.continue": "जारी रखें",
  "today.forYou": "आपके लिए चुना गया",
  "today.reflect": "आज का प्रश्न",
  "today.begin": "आरंभ करें",
  "today.minutes": "मिनट",
  "onboarding.skip": "अभी छोड़ें",
  "onboarding.next": "आगे",
  "onboarding.back": "पीछे",
  "onboarding.finish": "मंदिर में प्रवेश करें",
  "common.free": "निःशुल्क",
  "common.premium": "प्लस",
  "common.save": "सहेजें",
  "common.saved": "सहेजा गया",
  "common.cancel": "रद्द करें",
  "common.viewAll": "सभी देखें",
  "common.language": "भाषा",
  "footer.disclaimer": "टेम्पल ऑफ़ हीलिंग शिक्षा और कल्याण अभ्यास प्रदान करता है। यह चिकित्सा सेवा नहीं है और किसी रोग का निदान या उपचार नहीं करता। भारत में आपात स्थिति में 112 पर कॉल करें। मानसिक स्वास्थ्य सहायता: टेली-मानस 14416 (निःशुल्क, 24×7)।",
};

export const DICTS: Record<Lang, Record<DictKey, string>> = { en, hi };

export function translate(lang: Lang, key: DictKey): string {
  return DICTS[lang]?.[key] ?? en[key];
}
