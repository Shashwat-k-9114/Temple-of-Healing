import { CautionFlag, DesiredExperience, Intensity, TimeAvailable, TouchComfort, WellnessGoal } from "./schema";

export const GOAL_LABELS: Record<WellnessGoal, string> = {
  "stress-relief": "Stress relief",
  anxiety: "Easing anxiety",
  sleep: "Better sleep",
  "pain-relief": "Physical pain relief",
  digestion: "Digestive comfort",
  "energy-vitality": "More energy",
  "emotional-release": "Emotional release",
  clarity: "Mental clarity",
  "chronic-support": "Living with a chronic condition",
  respiratory: "Breathing / respiratory health",
  "skin-health": "Skin health",
  "immune-support": "Immune support",
  "spiritual-growth": "Spiritual growth",
  "self-discovery": "Self-discovery",
  relationships: "Relationships",
  "trauma-support": "Processing past experiences",
  detox: "A sense of reset / detox",
  "posture-movement": "Posture & movement",
  "weight-management": "Weight management",
};

export const DESIRED_EXPERIENCE_LABELS: Record<DesiredExperience, { label: string; description: string }> = {
  "hands-on-bodywork": { label: "Hands-on bodywork", description: "Massage, bodywork, or a practitioner working with touch." },
  "quiet-reflective-practice": {
    label: "Quiet, reflective practice",
    description: "Meditation, breathwork, journaling-adjacent practices.",
  },
  "guided-conversation": { label: "A guided conversation", description: "Talking it through with a practitioner, like a consultation." },
  "ritual-or-ceremony": { label: "Ritual or ceremony", description: "Something with intentional structure and symbolism." },
  "practical-technique-to-learn": { label: "A practical technique to learn", description: "Something you can practice yourself, ongoing." },
};

export const TIME_AVAILABLE_LABELS: Record<TimeAvailable, string> = {
  "under-20": "Under 20 minutes",
  "20-45": "20–45 minutes",
  "45-90": "45–90 minutes",
  "90-plus": "90 minutes or more",
};

export const TOUCH_COMFORT_LABELS: Record<TouchComfort, string> = {
  none: "No physical contact",
  "light-touch": "Light touch is fine",
  "hands-on": "Comfortable with hands-on work",
  "no-preference": "No preference",
};

export const INTENSITY_LABELS: Record<Intensity, string> = {
  gentle: "Gentle",
  moderate: "Moderate",
  intensive: "Intensive",
  "no-preference": "No preference",
};

export const CAUTION_FLAG_LABELS: Record<CautionFlag, string> = {
  pregnancy: "Currently pregnant",
  "heart-condition": "Heart condition or blood pressure concerns",
  "epilepsy-seizure": "Epilepsy or seizure history",
  "recent-surgery": "Recent surgery or injury",
  "severe-mental-illness": "Severe mental illness (e.g. psychosis)",
  "skin-condition-or-open-wound": "Skin condition or open wound",
  "blood-clotting-disorder-or-medication": "Blood-clotting disorder or blood thinners",
};

export interface IntakeStepDefinition {
  id: string;
  title: string;
  whyWeAsk: string;
  optional: boolean;
}

export const INTAKE_STEPS: IntakeStepDefinition[] = [
  {
    id: "name",
    title: "What should we call you?",
    whyWeAsk: "Purely so the guide can address you personally. Skip this if you'd rather stay anonymous.",
    optional: true,
  },
  {
    id: "goals",
    title: "What are you hoping to work on?",
    whyWeAsk: "This is the main signal we use to find techniques that fit — pick as many as feel relevant.",
    optional: false,
  },
  {
    id: "whatYoureCarrying",
    title: "Anything you'd like to say in your own words?",
    whyWeAsk: "Optional context that helps the guide understand your situation. Never shown to other users; you can skip it.",
    optional: true,
  },
  {
    id: "desiredExperience",
    title: "What kind of experience are you drawn to?",
    whyWeAsk: "Helps us weight hands-on vs. reflective vs. conversational techniques.",
    optional: true,
  },
  {
    id: "timeAvailable",
    title: "How much time can you realistically give this?",
    whyWeAsk: "So we don't recommend a 90-minute practice when you have 15 minutes most days.",
    optional: true,
  },
  {
    id: "touchComfort",
    title: "How do you feel about physical touch during a session?",
    whyWeAsk: "Some techniques are entirely hands-on; others involve none at all. This filters accordingly.",
    optional: true,
  },
  {
    id: "intensity",
    title: "What intensity are you looking for?",
    whyWeAsk: "A gentle preference steers away from vigorous cleanses or intensive bodywork, for example.",
    optional: true,
  },
  {
    id: "spiritualOpenness",
    title: "How open are you to spiritual or esoteric framing?",
    whyWeAsk:
      "Some traditions here are explicitly spiritual (e.g. chakra work); others are secular. This just tunes the mix — 1 means keep it secular, 5 means fully open.",
    optional: true,
  },
  {
    id: "cautionFlags",
    title: "Anything we should be cautious about?",
    whyWeAsk:
      "We'll flag or de-prioritize techniques whose own precautions mention these — never diagnosing, just surfacing the guide's existing cautions more clearly for you.",
    optional: true,
  },
  {
    id: "accessibilityNeeds",
    title: "Any accessibility needs we should know about?",
    whyWeAsk: "E.g. mobility limitations, sensory sensitivities. Helps tailor what to expect notes; entirely optional.",
    optional: true,
  },
];
