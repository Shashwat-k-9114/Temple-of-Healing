/**
 * Original editorial content written for Temple of Healing. These pieces avoid
 * citing specific studies on purpose: references must be added by a qualified
 * reviewer, never invented. Each is marked as pending expert review.
 */
export const EDITORIAL = [
  {
    slug: "how-we-classify-evidence",
    type: "RESEARCH_EXPLAINER",
    imprint: "temple_editorial",
    title: "How Temple of Healing classifies evidence",
    summary: "Why a meditation practice, an Ayurvedic tradition and astrology don't carry the same label here — and what each label means.",
    topics: ["evidence", "methodology"],
    body: `Temple of Healing brings together practices with very different histories. Some have been studied extensively; some are rooted in centuries of tradition but have little clinical research; and some make claims that research has not supported. Treating them as equivalent would be unfair to you and to the traditions themselves.

## The five classifications

**Research-supported for specific uses.** There is a reasonable body of good-quality research supporting this practice *for particular purposes*. This never means "proven for everything", and it never means a practice replaces medical care.

**Emerging evidence.** Early research looks promising, but studies are small, few, or not yet replicated.

**Inconclusive.** The practice has been studied, but results are mixed, or the studies have significant limitations.

**Traditional practice.** The practice is described by its tradition and practitioners, but has not been clinically established. This is where most entries in our library sit today, and it is the honest default until an editor with references reviews an entry.

**Therapeutic claims not supported.** Research has looked at specific health claims and has not supported them. We may still describe the practice's cultural meaning — but we will say clearly that it should not be relied on for health outcomes.

## What we will never do

We will not invent studies, statistics or endorsements. We will not upgrade a classification without a named reviewer and listed references. Every change is recorded in the technique's editorial history, which you can read on its page.

## Respecting tradition honestly

A practice can be meaningful, beautiful and worth exploring without being a medical treatment. Our aim is to describe each tradition faithfully *and* tell you plainly what is and isn't known.

*Temple of Healing editorial · pending review by an independent subject-matter expert.*`,
  },
  {
    slug: "the-quiet-hour-before-sleep",
    type: "ARTICLE",
    imprint: "temple_editorial",
    title: "The quiet hour before sleep",
    summary: "Small, practical ways to make the last hour of your day a little gentler.",
    topics: ["sleep", "rest", "habits"],
    body: `Many of us carry the pace of the day right up to the moment we lie down — messages, news, one more episode — and then wonder why sleep feels far away.

## Make the hour predictable

A similar sequence each evening — dimming lights, a warm drink without caffeine, a few pages of a book — can become a cue that the day is ending.

## Lower the light

Try softer, warmer lamps in the last hour, and put bright screens away a little earlier than usual.

## Set thoughts down

If your mind runs through tomorrow's tasks, write them down. Seeing them on paper can make it easier to stop rehearsing them.

## Let the body slow

A few minutes of slow breathing with a longer exhale, or a gentle body scan, can help you shift from doing to resting. The *Evening Wind-Down* practice in the Chamber of Rest is a good place to start.

## When to seek help

These habits support healthy sleep; they do not treat sleep disorders. If you regularly struggle to sleep for several weeks, snore loudly with pauses in breathing, or feel exhausted during the day, please speak to a doctor.

*Temple of Healing editorial · pending review by a sleep specialist.*`,
  },
  {
    slug: "what-pranayama-is-and-isnt",
    type: "ARTICLE",
    imprint: "temple_editorial",
    title: "Pranayama: what it is, and what it isn't",
    summary: "A short introduction to the yogic tradition of breath regulation — its roots, its practice, and its honest limits.",
    topics: ["breath", "yoga", "tradition"],
    body: `*Prāṇāyāma* is usually translated as the regulation or extension of *prāṇa* — breath, or life-force — and is one of the limbs of yoga described in classical Indian texts.

## In practice

Pranayama covers many techniques: slowing and lengthening the breath, alternate-nostril breathing, breath retention, and more vigorous practices. Traditionally they are learned gradually, from a teacher, after some familiarity with posture and sitting.

## What it is

A disciplined, attentive relationship with the breath. Many people find gentle breath practices calming and grounding, and slow breathing is a common feature of relaxation techniques.

## What it isn't

It is not a cure for disease, and it is not a replacement for medical treatment. Some forceful techniques and breath-holds are not suitable for everyone — including during pregnancy, or for people with heart or lung conditions, high blood pressure, or a history of panic attacks.

## Starting gently

If you are new, begin with simple, unforced practices such as a longer exhale, and learn more vigorous techniques from a qualified teacher.

*Temple of Healing editorial · pending review by a qualified yoga teacher.*`,
  },
  {
    slug: "returning-not-streaks",
    type: "ARTICLE",
    imprint: "temple_originals",
    title: "Why we don't count streaks",
    summary: "Temple of Healing measures returning, not perfection. Here's why.",
    topics: ["habits", "philosophy"],
    body: `Many apps count consecutive days and reset you to zero when you miss one. We've chosen not to.

A missed day is a normal part of life — illness, travel, a hard week. Losing a long streak can turn a wellbeing practice into a source of guilt, which is the opposite of what we hope to offer.

So in Temple of Healing, journeys wait for you. You can pause and resume at any time. Your progress is shown as practices completed and reflections written — never as a chain that breaks.

The practice is not in never leaving. It is in coming back.

*Temple of Healing editorial.*`,
  },
  {
    slug: "five-ways-to-ground-yourself",
    type: "CAROUSEL",
    imprint: "temple_moments",
    title: "Five ways to ground yourself in a busy moment",
    summary: "Simple, discreet techniques you can use anywhere — swipe through.",
    topics: ["grounding", "stress"],
    slides: [
      { heading: "Five ways to ground yourself", text: "When the moment feels too fast — swipe through." },
      { heading: "1 · Feet first", text: "Press your feet into the floor. Feel the ground pushing back." },
      { heading: "2 · Longer out", text: "Breathe in for four, out for six. Repeat five times." },
      { heading: "3 · Name five", text: "Silently name five things you can see." },
      { heading: "4 · Cool hands", text: "Notice the temperature of your hands, or hold something cool." },
      { heading: "5 · One task", text: "Choose one small next action. Only that one." },
      { heading: "Need more support?", text: "If distress is frequent or overwhelming, a qualified counsellor can help. In India, Tele-MANAS: 14416 (free, 24×7)." },
    ],
  },
  {
    slug: "printable-breath-card",
    type: "RESOURCE",
    imprint: "temple_editorial",
    title: "Printable: the long-exhale breath card",
    summary: "A one-page card to keep on your desk: four counts in, six counts out.",
    topics: ["breath", "resource"],
    body: `## The long-exhale breath

1. Sit comfortably. Let your shoulders drop.
2. Breathe in gently through the nose for **4**.
3. Breathe out slowly for **6**.
4. Repeat five to ten times.
5. Return to normal breathing and notice how you feel.

Never strain. Stop if you feel light-headed.

*Use your browser's Print option to print this card.*`,
  },
] as const;
