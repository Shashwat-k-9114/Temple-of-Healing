export const IMPRINT_META: Record<string, { name: string; description: string }> = {
  temple_editorial: { name: "Temple Editorial", description: "Careful writing on practice, tradition and evidence." },
  temple_originals: { name: "Temple Originals", description: "Our own series and essays." },
  temple_talks: { name: "Temple Talks", description: "Conversations with verified experts." },
  temple_moments: { name: "Temple Moments", description: "Short visual guides and carousels." },
  temple_audio: { name: "Temple Audio", description: "Podcasts, guided audio and sleep stories." },
  temple_live: { name: "Temple Live", description: "Recorded live sessions and workshops." },
};

export const TYPE_LABEL: Record<string, string> = {
  ARTICLE: "Article",
  VIDEO: "Video",
  SHORT: "Short",
  PODCAST: "Podcast",
  AUDIO: "Guided audio",
  SLEEP_STORY: "Sleep story",
  CAROUSEL: "Carousel",
  VISUAL_GUIDE: "Visual guide",
  RESEARCH_EXPLAINER: "Research explainer",
  RESOURCE: "Resource",
  LIVE_RECORDING: "Live recording",
};

export const TOPIC_TO_KINDS: Record<string, string[]> = {
  sleep: ["SLEEP", "RELAXATION"],
  rest: ["SLEEP", "RELAXATION"],
  breath: ["BREATHING"],
  stress: ["BREATHING", "GROUNDING"],
  grounding: ["GROUNDING"],
  habits: ["MINDFULNESS"],
  gratitude: ["GRATITUDE"],
  yoga: ["MOVEMENT", "BREATHING"],
  meditation: ["MEDITATION", "SILENT"],
};
