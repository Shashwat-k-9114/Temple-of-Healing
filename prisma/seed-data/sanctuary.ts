/**
 * Original Temple of Healing editorial content (written for this platform;
 * pending review by a qualified meditation teacher before public launch —
 * see README "Real content still required"). No third-party text.
 */
type Cue = "inhale" | "exhale" | "hold" | "bell";
export interface ScriptLine {
  at: number;
  text: string;
  cue?: Cue;
}

export const ROOMS = [
  { slug: "chamber-of-stillness", name: "The Chamber of Stillness", nameHi: "स्थिरता कक्ष", tagline: "Where the noise settles", atmosphere: "stillness", soundscape: "drone", order: 1,
    description: "A quiet stone room at the centre of the temple. Practices here help attention settle: simple sitting, breath awareness and silence." },
  { slug: "garden-of-release", name: "The Garden of Release", nameHi: "मुक्ति उद्यान", tagline: "Set down what you are carrying", atmosphere: "release", soundscape: "water", order: 2,
    description: "Water moving over stone. Practices for letting tension go — in the body, in the breath, and in the mind's grip on the day." },
  { slug: "chamber-of-rest", name: "The Chamber of Rest", nameHi: "विश्राम कक्ष", tagline: "Prepare the body for night", atmosphere: "rest", soundscape: "night", order: 3,
    description: "Low lamplight and a long exhale. Wind-down practices and body scans for the hour before sleep." },
  { slug: "garden-of-renewal", name: "The Garden of Renewal", nameHi: "नवजीवन उद्यान", tagline: "Begin again, gently", atmosphere: "renewal", soundscape: "birds", order: 4,
    description: "Morning light through a courtyard. Energising breath, gentle movement and intention-setting for the start of a day." },
  { slug: "the-space-within", name: "The Space Within", nameHi: "अंतर्मन", tagline: "Turn towards yourself", atmosphere: "within", soundscape: "drone", order: 5,
    description: "An inward room for mindfulness and self-compassion — noticing thoughts and feelings without having to fix them." },
  { slug: "hall-of-reflection", name: "The Hall of Reflection", nameHi: "चिंतन कक्ष", tagline: "Look back with kindness", atmosphere: "reflection", soundscape: "rain", order: 6,
    description: "A long gallery with water at its feet. Gratitude, contemplation and guided reflection, often followed by a journal entry." },
  { slug: "forest-of-balance", name: "The Forest of Balance", nameHi: "संतुलन वन", tagline: "Feet on the earth", atmosphere: "balance", soundscape: "forest", order: 7,
    description: "Tall trees and steady ground. Grounding practices and mindful movement for when you feel scattered or unsteady." },
] as const;

const SAFE_GENERAL =
  "Stop at any time. If you feel dizzy, faint, short of breath or distressed, return to normal breathing and open your eyes. This is a wellbeing practice, not medical treatment.";
const SAFE_BREATH =
  "Breathe gently — never strain. Skip breath-holds if you are pregnant, have high blood pressure, heart or lung conditions, or a history of panic attacks, and check with your doctor if unsure. Stop if you feel light-headed.";
const SAFE_MOVE =
  "Move only within a comfortable range. Skip any movement that causes pain, and consult a physiotherapist or doctor first if you have an injury, recent surgery or are pregnant.";
const SAFE_REFLECT =
  "Reflection can bring up strong feelings. You can pause or stop whenever you like. If difficult memories feel overwhelming, consider speaking with a qualified counsellor.";

function breathCycles(start: number, count: number, p: { inhale: number; hold: number; exhale: number; holdOut: number }): ScriptLine[] {
  const out: ScriptLine[] = [];
  let t = start;
  for (let i = 0; i < count; i++) {
    out.push({ at: t, text: "Breathe in", cue: "inhale" });
    t += p.inhale;
    if (p.hold) {
      out.push({ at: t, text: "Hold, softly", cue: "hold" });
      t += p.hold;
    }
    out.push({ at: t, text: "Breathe out", cue: "exhale" });
    t += p.exhale;
    if (p.holdOut) {
      out.push({ at: t, text: "Rest empty", cue: "hold" });
      t += p.holdOut;
    }
  }
  return out;
}

const box = { inhale: 4, hold: 4, exhale: 4, holdOut: 4 };
const longExhale = { inhale: 4, hold: 0, exhale: 6, holdOut: 0 };
const evening = { inhale: 4, hold: 2, exhale: 7, holdOut: 0 };

export const PRACTICES = [
  {
    slug: "arriving-in-stillness", room: "chamber-of-stillness", kind: "MEDITATION", title: "Arriving in Stillness", durationSec: 300, order: 1,
    summary: "Five minutes to land: settle the body, notice the breath, and let the day's momentum slow.",
    safetyNote: SAFE_GENERAL,
    script: [
      { at: 0, text: "Find a position where you can be both comfortable and awake.", cue: "bell" },
      { at: 15, text: "Let your eyes close, or rest your gaze softly on the floor ahead." },
      { at: 35, text: "Notice where your body meets the ground. Let that contact hold you." },
      { at: 70, text: "Now find the breath — wherever you feel it most clearly." },
      { at: 105, text: "There is nothing to change. Just notice each breath arrive, and leave." },
      { at: 150, text: "When the mind wanders, that is not a mistake. Notice where it went, and return." },
      { at: 200, text: "Stay with the next breath. Only this one." },
      { at: 250, text: "Begin to widen your attention: sounds in the room, the temperature of the air." },
      { at: 280, text: "When you're ready, open your eyes. Take this quiet with you.", cue: "bell" },
    ],
  },
  {
    slug: "silent-sitting-ten", room: "chamber-of-stillness", kind: "SILENT", title: "Silent Sitting", durationSec: 600, order: 2,
    summary: "Ten minutes of unguided silence, held between two bells. For those who simply want the space.",
    safetyNote: SAFE_GENERAL,
    script: [
      { at: 0, text: "Settle. The next bell will mark the end.", cue: "bell" },
      { at: 300, text: "Halfway." },
      { at: 595, text: "Gently return.", cue: "bell" },
    ],
  },
  {
    slug: "box-breath", room: "chamber-of-stillness", kind: "BREATHING", title: "Square Breath", durationSec: 260, order: 3,
    summary: "An even four-count rhythm — in, hold, out, rest — to steady a busy mind.",
    safetyNote: SAFE_BREATH, breathPattern: box,
    script: [
      { at: 0, text: "Sit tall but soft. We'll breathe in an even square: four counts each side.", cue: "bell" },
      { at: 12, text: "Follow the shape. If any count feels too long, shorten it — comfort comes first." },
      ...breathCycles(20, 14, box),
      { at: 248, text: "Let the breath return to its own rhythm. Notice how you feel now.", cue: "bell" },
    ],
  },
  {
    slug: "long-exhale-release", room: "garden-of-release", kind: "BREATHING", title: "The Long Exhale", durationSec: 240, order: 1,
    summary: "Breathing out for longer than you breathe in — a simple, gentle way to invite the body to slow down.",
    safetyNote: SAFE_BREATH, breathPattern: longExhale,
    script: [
      { at: 0, text: "Let your shoulders drop away from your ears.", cue: "bell" },
      { at: 10, text: "We'll breathe in for four, and out for six. No holding." },
      ...breathCycles(18, 21, longExhale),
      { at: 228, text: "Release the count. Notice the space the exhale has left behind.", cue: "bell" },
    ],
  },
  {
    slug: "releasing-the-body", room: "garden-of-release", kind: "RELAXATION", title: "Releasing the Body", durationSec: 540, order: 2,
    summary: "A progressive release from the face to the feet, letting each region soften in turn.",
    safetyNote: SAFE_GENERAL,
    script: [
      { at: 0, text: "Lie down or sit back. Let the surface beneath you take your weight.", cue: "bell" },
      { at: 25, text: "Bring attention to your forehead. Let it smooth, as if warm water were passing over it." },
      { at: 70, text: "Your jaw. Let the teeth part slightly. Let the tongue rest." },
      { at: 115, text: "Your shoulders and arms. Let them become heavy, all the way to the fingertips." },
      { at: 175, text: "Your chest and belly. Let the breath move them freely, without effort." },
      { at: 235, text: "Your lower back and hips. Let them settle deeper into support." },
      { at: 300, text: "Your legs. Heavy thighs, soft knees, loose ankles." },
      { at: 360, text: "Your feet. Let the toes uncurl." },
      { at: 410, text: "Now feel the whole body together, resting, released." },
      { at: 490, text: "Slowly wiggle your fingers and toes. Return in your own time.", cue: "bell" },
    ],
  },
  {
    slug: "evening-wind-down", room: "chamber-of-rest", kind: "SLEEP", title: "Evening Wind-Down", durationSec: 600, order: 1,
    summary: "Ten unhurried minutes to close the day: slow breathing and a soft body scan before sleep.",
    safetyNote: SAFE_GENERAL + " Do not use while driving or operating machinery.", breathPattern: evening,
    script: [
      { at: 0, text: "Dim the lights if you can. Lie down and let the day be finished.", cue: "bell" },
      { at: 20, text: "We'll start with a few slow breaths: in for four, a short pause, and a long breath out." },
      ...breathCycles(30, 8, evening),
      { at: 140, text: "Let go of the count. Let your breath find its own slow pace." },
      { at: 190, text: "Notice your face, and let it soften." },
      { at: 250, text: "Notice your hands. Let them be heavy and still." },
      { at: 320, text: "Notice your legs and feet. Warm, heavy, resting." },
      { at: 400, text: "If thoughts about tomorrow arrive, you can set them down. They'll be there in the morning." },
      { at: 480, text: "There is nothing else to do tonight." },
      { at: 570, text: "Rest now.", cue: "bell" },
    ],
  },
  {
    slug: "body-scan-for-sleep", room: "chamber-of-rest", kind: "SLEEP", title: "Body Scan for Sleep", durationSec: 900, order: 2, premium: true,
    summary: "A longer, slower journey through the body, designed to be listened to in bed.",
    safetyNote: SAFE_GENERAL + " Do not use while driving.",
    script: [
      { at: 0, text: "Settle into bed. You don't need to stay awake for the end of this.", cue: "bell" },
      { at: 40, text: "Feel the weight of your head on the pillow." },
      { at: 120, text: "Your eyes, heavy behind the lids." },
      { at: 200, text: "Your throat and neck, open and soft." },
      { at: 290, text: "Your arms, from shoulder to fingertip, sinking." },
      { at: 380, text: "Your breath, slow and quiet, like the sea far away." },
      { at: 480, text: "Your belly rising and falling on its own." },
      { at: 580, text: "Your legs, long and heavy." },
      { at: 680, text: "Your feet, warm." },
      { at: 780, text: "The whole body, resting in the dark." },
      { at: 880, text: "Sleep well." },
    ],
  },
  {
    slug: "morning-intention", room: "garden-of-renewal", kind: "MINDFULNESS", title: "Morning Intention", durationSec: 300, order: 1,
    summary: "Five minutes to begin the day on purpose: three breaths, a body check, and one intention.",
    safetyNote: SAFE_GENERAL,
    script: [
      { at: 0, text: "Good morning. Sit up, feet on the floor.", cue: "bell" },
      { at: 12, text: "Take three slower breaths, letting each one be a little fuller." },
      { at: 50, text: "Scan the body briefly. What feels rested? What feels tight?" },
      { at: 100, text: "Now ask: what matters most to me today?" },
      { at: 150, text: "Choose one quality you'd like to bring — patience, focus, kindness, courage." },
      { at: 200, text: "Picture one moment later today where you could bring it." },
      { at: 260, text: "Hold the intention lightly. Begin your day.", cue: "bell" },
    ],
  },
  {
    slug: "gentle-waking-movement", room: "garden-of-renewal", kind: "MOVEMENT", title: "Gentle Waking Movement", durationSec: 420, order: 2,
    summary: "Seven minutes of slow, standing movement to wake the spine, shoulders and hips.",
    safetyNote: SAFE_MOVE,
    script: [
      { at: 0, text: "Stand with your feet hip-width apart, knees soft.", cue: "bell" },
      { at: 15, text: "Breathe in and raise your arms overhead. Breathe out and lower them. Repeat slowly." },
      { at: 75, text: "Roll your shoulders back in slow circles, then forward." },
      { at: 135, text: "Hands on hips. Make small, slow circles with the hips in one direction, then the other." },
      { at: 205, text: "Let your chin drop towards your chest and gently roll down a little way, only as far as is comfortable. Roll up slowly." },
      { at: 275, text: "Shift your weight from foot to foot, feeling the ground." },
      { at: 335, text: "Reach your arms wide, as if greeting the morning. Lower them." },
      { at: 390, text: "Stand still and notice your body, awake.", cue: "bell" },
    ],
  },
  {
    slug: "noting-thoughts", room: "the-space-within", kind: "MINDFULNESS", title: "Noting Thoughts", durationSec: 480, order: 1,
    summary: "Learn to notice thoughts as passing events — 'planning', 'remembering', 'worrying' — without following them.",
    safetyNote: SAFE_GENERAL,
    script: [
      { at: 0, text: "Settle, and let attention rest on the breath.", cue: "bell" },
      { at: 30, text: "Thoughts will come. Instead of following one, give it a quiet, one-word label." },
      { at: 70, text: "Planning. Remembering. Worrying. Judging. Imagining." },
      { at: 120, text: "Label it softly, then return to the breath. No need to push the thought away." },
      { at: 200, text: "Notice: a thought is something that happens, not something you must obey." },
      { at: 300, text: "If one returns again and again, label it again. Kindly, patiently." },
      { at: 420, text: "Let the labels go. Rest with the breath for a few moments." },
      { at: 465, text: "Open your eyes when you're ready.", cue: "bell" },
    ],
  },
  {
    slug: "kindness-towards-yourself", room: "the-space-within", kind: "MEDITATION", title: "Kindness Towards Yourself", durationSec: 420, order: 2,
    summary: "A short self-compassion practice: offering yourself the warmth you'd offer a friend.",
    safetyNote: SAFE_REFLECT,
    script: [
      { at: 0, text: "Place a hand on your chest, or wherever feels comforting.", cue: "bell" },
      { at: 20, text: "Bring to mind something that has been hard for you lately. Not the hardest thing — something manageable." },
      { at: 70, text: "Acknowledge it simply: this is difficult right now." },
      { at: 120, text: "Remind yourself: difficulty is part of every human life. I am not alone in this." },
      { at: 180, text: "Ask: what would I say to a close friend who felt this way?" },
      { at: 240, text: "Offer those words to yourself, silently. May I be patient with myself. May I be kind to myself." },
      { at: 330, text: "Notice any warmth, or any resistance. Both are welcome." },
      { at: 390, text: "Let the hand rest. Return gently.", cue: "bell" },
    ],
  },
  {
    slug: "three-good-things", room: "hall-of-reflection", kind: "GRATITUDE", title: "Three Good Things", durationSec: 360, order: 1,
    summary: "Recall three things that went well today, and what part you played in them.",
    safetyNote: SAFE_REFLECT,
    script: [
      { at: 0, text: "Sit comfortably. Let the day replay itself, without judgement.", cue: "bell" },
      { at: 30, text: "Find one thing that went well today. It can be very small." },
      { at: 90, text: "Stay with it. What made it possible? Did you play a part?" },
      { at: 150, text: "Now a second good thing." },
      { at: 210, text: "And a third." },
      { at: 270, text: "Notice how it feels to remember these." },
      { at: 320, text: "You may like to write them in your journal.", cue: "bell" },
    ],
  },
  {
    slug: "contemplating-a-question", room: "hall-of-reflection", kind: "REFLECTION", title: "Sitting with a Question", durationSec: 480, order: 2,
    summary: "Hold one open question lightly and listen for what arises, rather than reasoning towards an answer.",
    safetyNote: SAFE_REFLECT,
    script: [
      { at: 0, text: "Settle with a few slow breaths.", cue: "bell" },
      { at: 30, text: "Here is a question to hold: What am I ready to let go of?" },
      { at: 60, text: "You don't need to answer. Ask it, and then listen." },
      { at: 150, text: "Ask again, softly. Notice images, words, or feelings — or nothing at all." },
      { at: 260, text: "If an answer comes, don't grip it. Let it be one possibility among many." },
      { at: 380, text: "Let the question rest." },
      { at: 450, text: "Take whatever arose into your journal, if you wish.", cue: "bell" },
    ],
  },
  {
    slug: "five-senses-grounding", room: "forest-of-balance", kind: "GROUNDING", title: "Five Senses Grounding", durationSec: 300, order: 1,
    summary: "A sensory grounding exercise — five things you see, four you hear, three you feel — for scattered or overwhelming moments.",
    safetyNote: SAFE_GENERAL,
    script: [
      { at: 0, text: "Keep your eyes open. Let your feet rest flat on the floor.", cue: "bell" },
      { at: 15, text: "Name, silently, five things you can see." },
      { at: 70, text: "Four things you can hear — near and far." },
      { at: 125, text: "Three things you can feel: your clothes, the chair, the air on your skin." },
      { at: 180, text: "Two things you can smell, or two scents you like." },
      { at: 225, text: "One slow breath that you can taste — cool air in, warm air out." },
      { at: 265, text: "You are here. This is now.", cue: "bell" },
    ],
  },
  {
    slug: "walking-slowly", room: "forest-of-balance", kind: "MOVEMENT", title: "Walking Slowly", durationSec: 480, order: 2,
    summary: "Mindful walking indoors or outside: feeling each step lift, move and land.",
    safetyNote: SAFE_MOVE + " Walk somewhere safe and familiar; keep your eyes open.",
    script: [
      { at: 0, text: "Find a short path — ten steps is enough. Stand at one end.", cue: "bell" },
      { at: 20, text: "Feel your weight in both feet. Then begin to walk, more slowly than usual." },
      { at: 60, text: "Notice the lift of the heel. The swing of the leg. The landing." },
      { at: 140, text: "At the end of the path, pause, turn slowly, and begin again." },
      { at: 240, text: "If the mind runs ahead, bring it back to the soles of the feet." },
      { at: 380, text: "Gradually come to stillness. Stand, and feel the ground holding you." },
      { at: 460, text: "Carry this steadiness with you.", cue: "bell" },
    ],
  },
  {
    slug: "steadying-breath-in-the-moment", room: "forest-of-balance", kind: "BREATHING", title: "One-Minute Steadying Breath", durationSec: 70, order: 3,
    summary: "A sixty-second reset: five slow breaths with a longer exhale, for use anywhere.",
    safetyNote: SAFE_BREATH, breathPattern: longExhale,
    script: [
      { at: 0, text: "Five slow breaths. Longer out than in.", cue: "bell" },
      ...breathCycles(5, 6, longExhale),
      { at: 66, text: "Steady.", cue: "bell" },
    ],
  },
];
