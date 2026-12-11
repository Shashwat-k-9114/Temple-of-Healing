/** Original Temple of Healing editorial journeys (pending expert review before launch). */
type Day = [title: string, teaching: string, practice: string | null, prompt: string];

interface JourneySeed {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  theme: string;
  premium: boolean;
  order: number;
  days: Day[];
}

const stillness: Day[] = [
  ["Arriving", "Stillness is not something you create; it is what remains when you stop adding to the noise. Today, simply arrive.", "arriving-in-stillness", "What did you notice when you paused today?"],
  ["The breath as anchor", "The breath is always here, and always now. Returning to it is the whole practice — not staying with it perfectly.", "box-breath", "When did your mind wander most today, and where did it go?"],
  ["Noticing without fixing", "Much restlessness comes from trying to fix every feeling the moment it appears. Today, practise noticing first.", "noting-thoughts", "Which thought returned most often? What label did you give it?"],
  ["The body is listening", "Tension often settles in the jaw, shoulders and belly before we notice it in the mind.", "releasing-the-body", "Where do you tend to hold tension? What helped it soften?"],
  ["Silence", "Today there is less guidance and more space. If it feels long, that is useful information, not failure.", "silent-sitting-ten", "What was it like to sit without instructions?"],
  ["Stillness in motion", "Stillness can travel with you. Try carrying a slower pace into one ordinary task today.", "walking-slowly", "Which everyday moment could become a small practice?"],
  ["Continuing", "Seven days is a beginning. Choose one practice from this week you'd like to keep.", "arriving-in-stillness", "What will you keep from this week, and when will you do it?"],
];

const night: Day[] = [
  ["The hour before", "Sleep tends to come more easily when the last hour of the day is quieter and more predictable. Tonight, notice what yours looks like.", "evening-wind-down", "What did your last hour before bed look like tonight?"],
  ["A slower exhale", "A long, unforced exhale is one of the simplest ways to signal the end of effort.", "long-exhale-release", "How did your body respond to the longer exhale?"],
  ["Setting the day down", "Unfinished thoughts often follow us to bed. Writing them down can help put them somewhere other than your mind.", "three-good-things", "Write down anything still on your mind, then one thing that went well."],
  ["Releasing the body", "Lying down is not the same as resting. Tonight, let each part of the body be released in turn.", "releasing-the-body", "Which part of your body was hardest to relax?"],
  ["Light and screens", "Bright light late in the evening may make it harder to feel sleepy. Try dimming lights and screens a little earlier tonight.", "evening-wind-down", "What small change to your evening could you try for the next week?"],
  ["When sleep doesn't come", "If you lie awake, try not to fight it. Rest is still valuable. If sleeplessness persists for weeks, it's worth speaking to a doctor.", "body-scan-for-sleep", "How do you usually respond to lying awake? What would be kinder?"],
  ["Your evening ritual", "Choose two or three steps from this week and make them your own evening ritual.", "evening-wind-down", "Describe the evening ritual you'd like to keep."],
];

const stress: Day[] = [
  ["Naming stress", "Stress is the body's way of preparing for demand. Naming what you feel — 'tight', 'rushed', 'on edge' — is a first step.", "steadying-breath-in-the-moment", "Where did you notice stress in your body today?"],
  ["The longer exhale", "When you feel pressure building, a slower exhale is something you can do anywhere, with no one noticing.", "long-exhale-release", "When could you use a one-minute breath tomorrow?"],
  ["Coming back to the senses", "Worry lives in the future. The senses only work in the present.", "five-senses-grounding", "Which of your senses brought you back most quickly?"],
  ["Thoughts are not orders", "A stressful thought can feel like an instruction. Labelling it — 'worrying' — creates a little space.", "noting-thoughts", "Which worry did you label today? Did the label change anything?"],
  ["Releasing what the body holds", "Stress often remains in the body after the moment has passed.", "releasing-the-body", "What did your body feel like before and after today's practice?"],
  ["Being kind under pressure", "Self-criticism adds a second layer of stress to the first. Try offering yourself the support you'd offer a colleague.", "kindness-towards-yourself", "What would you say to a friend in your situation?"],
  ["Your toolkit", "You now have several small tools. Notice which one suits which kind of moment. If stress feels unmanageable, a counsellor can help.", "steadying-breath-in-the-moment", "List your tools and when you'll use each one."],
];

const gratitude: Day[] = [
  ["Noticing the good", "Gratitude is less a feeling to produce than a habit of noticing what is already here.", "three-good-things", "Three good things from today."],
  ["Small things", "Today, look for something so small you'd usually ignore it.", "three-good-things", "What small thing did you almost miss?"],
  ["People", "Bring to mind someone who has made your life easier, in large or small ways.", "contemplating-a-question", "Who came to mind, and what did they do?"],
  ["Your own part", "Gratitude can include appreciating your own effort and choices.", "kindness-towards-yourself", "What did you do today that you can appreciate?"],
  ["Difficult days", "Gratitude does not mean pretending difficulty isn't there. Both can be true at once.", "three-good-things", "What was hard today, and what helped, even a little?"],
  ["Expressing thanks", "Consider telling someone, briefly, what they meant to you.", null, "Who might you thank, and what would you say?"],
  ["Keeping the habit", "A few lines most evenings is enough. Choose when you'll keep noticing.", "three-good-things", "When in your day will gratitude fit best?"],
];

const intention: Day[] = [
  ["What matters", "An intention is a direction, not a target. Begin by asking what matters to you.", "morning-intention", "What matters most to you at this stage of life?"],
  ["One quality", "Choose one quality you'd like to bring to your days — patience, curiosity, steadiness.", "morning-intention", "Which quality did you choose, and why?"],
  ["Noticing drift", "We drift from our intentions all the time. Noticing the drift is part of the practice.", "noting-thoughts", "When did you drift today? What pulled you?"],
  ["Small actions", "Intentions become real through small, repeatable actions.", "gentle-waking-movement", "What one small action expresses your intention?"],
  ["Saying no", "Living with intention sometimes means declining what doesn't fit.", "contemplating-a-question", "What might you say no to, to make room for what matters?"],
  ["Evening review", "At day's end, look back without judgement: where did your intention show up?", "three-good-things", "Where did your intention show up today?"],
  ["Renewing", "Intentions need renewing. Decide how you'll return to yours each morning.", "morning-intention", "How will you remind yourself of your intention?"],
];

const home: Day[] = [
  ["Returning", "Coming home to yourself begins with noticing how you are, right now, without needing to be different.", "arriving-in-stillness", "How are you, honestly, today?"],
  ["The body as home", "Your body is where every experience happens. Today, spend a few minutes simply inhabiting it.", "releasing-the-body", "What did you notice about your body today?"],
  ["Feelings as visitors", "Feelings come and go like weather. You can notice them without being swept away.", "noting-thoughts", "Which feelings visited today?"],
  ["Kindness", "Treat yourself as someone you are responsible for caring for.", "kindness-towards-yourself", "How did you care for yourself today?"],
  ["Ground", "When life feels unsteady, return to what is solid: feet, breath, the present moment.", "five-senses-grounding", "What helps you feel steady?"],
  ["What you value", "Reconnecting with your values is another way of returning home.", "contemplating-a-question", "Which of your values felt most alive today?"],
  ["Home, again and again", "You will leave yourself many times. The practice is in coming back.", "arriving-in-stillness", "What will help you remember to return?"],
];

const awarenessThemes: [string, string, string][] = [
  ["Naming feelings", "Simply naming an emotion — 'sad', 'irritated', 'uneasy' — can make it feel more manageable.", "noting-thoughts"],
  ["Feelings in the body", "Emotions often show up first as sensations: a tight throat, a heavy chest, a restless stomach.", "releasing-the-body"],
  ["Pleasant, unpleasant, neutral", "Most moments carry a tone. Noticing it helps you see your reactions more clearly.", "arriving-in-stillness"],
  ["Triggers", "Some situations reliably set off strong feelings. Knowing yours is useful, not shameful.", "contemplating-a-question"],
  ["Pause before reacting", "A single slow breath between feeling and action can change what happens next.", "steadying-breath-in-the-moment"],
  ["Mixed feelings", "Two feelings can be present at once — relief and sadness, love and frustration.", "kindness-towards-yourself"],
  ["Rest", "Awareness takes energy. Today, rest is the practice.", "evening-wind-down"],
];

const habitThemes: [string, string, string][] = [
  ["Start small", "A habit that is easy to do is a habit you are more likely to keep. Begin with something that takes two minutes.", "steadying-breath-in-the-moment"],
  ["Attach it", "Link the new habit to something you already do — after morning tea, before brushing your teeth.", "morning-intention"],
  ["Make it pleasant", "Habits we enjoy last longer. Notice what makes this practice pleasant for you.", "arriving-in-stillness"],
  ["Missing a day", "Missing a day is normal. What matters is returning, not a perfect record.", "kindness-towards-yourself"],
  ["Environment", "Make the habit easy to see and start: a cushion in view, a reminder on your phone.", "morning-intention"],
  ["Notice the effect", "Pay attention to how you feel after practising. That noticing is what makes a habit worth keeping.", "three-good-things"],
  ["Rest and review", "Look back over the week. What worked? What would you change?", "contemplating-a-question"],
];

function cycle(themes: [string, string, string][], weeks: number, label: string): Day[] {
  const out: Day[] = [];
  for (let w = 0; w < weeks; w++) {
    for (const [title, teaching, practice] of themes) {
      const week = w + 1;
      out.push([
        weeks > 1 ? `${title} · week ${week}` : title,
        week === 1 ? teaching : `${teaching} This week, notice how your ${label} has changed since you began.`,
        practice,
        week === 1 ? `Reflect on today's theme: ${title.toLowerCase()}.` : `How does ${title.toLowerCase()} feel different in week ${week}?`,
      ]);
    }
  }
  return out;
}

export const JOURNEYS: JourneySeed[] = [
  { slug: "finding-stillness", title: "Finding Stillness", subtitle: "Seven days to settle a busy mind", theme: "stillness", premium: false, order: 1, days: stillness,
    description: "A gentle introduction to sitting practice. Each day pairs a short teaching with a guided practice and one reflection. No experience needed." },
  { slug: "restoring-the-night", title: "Restoring the Night", subtitle: "A week of kinder evenings", theme: "rest", premium: false, order: 2, days: night,
    description: "Build a calmer evening routine, one small change at a time. This journey supports healthy sleep habits; it does not treat sleep disorders — speak to a doctor about persistent insomnia." },
  { slug: "managing-everyday-stress", title: "Managing Everyday Stress", subtitle: "Small tools for ordinary pressure", theme: "stress", premium: false, order: 3, days: stress,
    description: "Practical, portable techniques for everyday pressure at work and at home. For ongoing anxiety or distress, please consider speaking with a qualified professional." },
  { slug: "cultivating-gratitude", title: "Cultivating Gratitude", subtitle: "Seven evenings of noticing", theme: "gratitude", premium: false, order: 4, days: gratitude,
    description: "A short evening practice of noticing what went well — and honestly acknowledging what didn't." },
  { slug: "living-with-intention", title: "Living with Intention", subtitle: "A week of beginning on purpose", theme: "intention", premium: true, order: 5, days: intention,
    description: "Morning practices and evening reviews to help your days reflect what matters to you." },
  { slug: "coming-home-to-yourself", title: "Coming Home to Yourself", subtitle: "Seven days of returning", theme: "home", premium: false, order: 6, days: home,
    description: "A week of practices for reconnecting with your body, feelings and values." },
  { slug: "building-emotional-awareness", title: "Building Emotional Awareness", subtitle: "Fourteen days with your feelings", theme: "awareness", premium: true, order: 7, days: cycle(awarenessThemes, 2, "awareness"),
    description: "Two weeks of learning to notice, name and make room for emotions. Not a substitute for therapy." },
  { slug: "developing-sustainable-habits", title: "Developing Sustainable Habits", subtitle: "Twenty-one days, no streaks", theme: "habits", premium: true, order: 8, days: cycle(habitThemes, 3, "practice"),
    description: "Three weeks to make a small wellbeing practice part of ordinary life — built around returning, not perfection." },
];
