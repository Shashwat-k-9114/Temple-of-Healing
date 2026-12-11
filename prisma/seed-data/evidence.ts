/**
 * PROPOSED evidence classifications for a small number of entries, each tied
 * to a real, citable source. These were drafted with AI assistance and are
 * recorded as *proposals*: references are stored unverified (verifiedAt =
 * null) and every change is logged in EditorialReview so a qualified reviewer
 * can confirm or revert it in /admin/wisdom. All other entries keep the honest
 * default (TRADITIONAL) until reviewed.
 */
export const EVIDENCE_PROPOSALS: {
  match: string;
  level?: "ESTABLISHED" | "EMERGING" | "INCONCLUSIVE" | "UNSUPPORTED";
  summary?: string;
  limitations?: string;
  references: { citation: string; kind: string }[];
}[] = [
  {
    match: "Dhyana (Meditation)",
    level: "ESTABLISHED",
    summary: "Systematic reviews of mindfulness meditation programmes have found modest improvements in symptoms of anxiety, depression and pain compared with control conditions. This supports meditation as a wellbeing practice for these specific outcomes — not as a replacement for treatment.",
    limitations: "Effects are generally modest; many studies are short, and benefits vary widely between people and programmes. Evidence for other claimed effects is weaker.",
    references: [{ citation: "Goyal M, Singh S, Sibinga EMS, et al. Meditation programs for psychological stress and well-being: a systematic review and meta-analysis. JAMA Internal Medicine. 2014;174(3):357–368.", kind: "review" }],
  },
  {
    match: "Yoga (General Practice)",
    level: "EMERGING",
    summary: "Reviews have found that yoga may produce small-to-moderate improvements in function and pain for chronic non-specific low back pain in the short term. Evidence for many other claimed benefits is limited.",
    limitations: "Studies vary in style of yoga and quality; long-term effects are less certain. Some postures carry injury risk without appropriate guidance.",
    references: [{ citation: "Wieland LS, Skoetz N, Pilkington K, et al. Yoga treatment for chronic non-specific low back pain. Cochrane Database of Systematic Reviews. 2017;(1):CD010671.", kind: "review" }],
  },
  {
    match: "Acupuncture",
    level: "EMERGING",
    summary: "An individual-patient-data meta-analysis found acupuncture associated with greater pain reduction than usual care and modestly greater than sham acupuncture for several chronic pain conditions.",
    limitations: "Differences versus sham procedures are small; evidence for non-pain conditions is generally weaker. Must be performed by a trained practitioner using sterile single-use needles.",
    references: [{ citation: "Vickers AJ, Vertosick EA, Lewith G, et al. Acupuncture for chronic pain: update of an individual patient data meta-analysis. The Journal of Pain. 2018;19(5):455–474.", kind: "review" }],
  },
  {
    match: "Reiki",
    level: "INCONCLUSIVE",
    summary: "A Cochrane review found insufficient evidence to say whether Reiki is useful for people over 16 with anxiety or depression.",
    limitations: "Few, small studies of limited quality.",
    references: [{ citation: "Joyce J, Herbison GP. Reiki for depression and anxiety. Cochrane Database of Systematic Reviews. 2015;(4):CD006833.", kind: "review" }],
  },
  {
    match: "Homeopathy",
    level: "UNSUPPORTED",
    summary: "A comprehensive government review of systematic reviews concluded there were no health conditions for which there was reliable evidence that homeopathy is effective.",
    limitations: "Relying on homeopathy instead of effective treatment can delay care for serious conditions.",
    references: [{ citation: "National Health and Medical Research Council (Australia). NHMRC Information Paper: Evidence on the effectiveness of homeopathy for treating health conditions. Canberra: NHMRC; 2015.", kind: "guideline" }],
  },
  {
    match: "Astrology (Jyotish Healing)",
    level: "UNSUPPORTED",
    summary: "Controlled tests have not supported astrology's ability to predict personality or outcomes. It can be explored as a cultural and reflective tradition, but should not guide health decisions.",
    references: [{ citation: "Carlson S. A double-blind test of astrology. Nature. 1985;318:419–425.", kind: "study" }],
  },
  {
    match: "Applied Kinesiology",
    level: "UNSUPPORTED",
    summary: "Controlled testing has found applied kinesiology muscle-testing unreliable for assessing nutritional status or diagnosing conditions.",
    limitations: "Using muscle testing for diagnosis may delay appropriate medical assessment.",
    references: [{ citation: "Kenney JJ, Clemens R, Forsythe KD. Applied kinesiology unreliable for assessing nutrient status. Journal of the American Dietetic Association. 1988;88(6):698–704.", kind: "study" }],
  },
  {
    match: "Ayurvedic Herbal Medicine (Rasashastra)",
    summary: "Rasashastra preparations deliberately incorporate metals and minerals. Independent testing has found lead, mercury or arsenic in a proportion of Ayurvedic products sold online. Use only under a qualified, registered practitioner and inform your doctor.",
    references: [{ citation: "Saper RB, Phillips RS, Sehgal A, et al. Lead, mercury, and arsenic in US- and Indian-manufactured Ayurvedic medicines sold via the Internet. JAMA. 2008;300(8):915–923.", kind: "study" }],
  },
];

/** Practices that should be undertaken only with a qualified practitioner. */
export const SUPERVISION_REQUIRED = [
  "Acupuncture", "Chiropractic Therapy", "Osteopathy", "Cranial Osteopathy", "Ayurvedic Herbal Medicine (Rasashastra)",
  "Siddha Medicine", "Unani Medicine", "Hypnotherapy", "Cleansing Therapy", "Naturopathy", "Massage Therapy", "Past Life Regression Therapy",
];
