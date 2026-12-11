"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { sendGuideMessage, deleteConversation } from "@/lib/actions/guide";
import type { GuideStatus } from "@/lib/ai/pipeline";
import { Mark } from "@/components/art/motifs";
import { IconArrow, IconClose, IconMenu } from "@/components/ui/icons";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: { id: string; title: string; href: string }[];
  cards: { type: string; id: string; title: string; subtitle: string; href: string }[];
  crisis?: boolean;
  pending?: boolean;
}

const SUGGESTIONS = [
  "I have five minutes and feel tense. What could help?",
  "What is pranayama, and what does research say about it?",
  "Help me wind down before bed tonight.",
  "I'd like to talk to someone qualified about stress.",
];

/** Renders [[type:id]] citation markers as numbered footnote links. */
function withCitations(text: string, citations: ChatMessage["citations"]) {
  const parts = text.split(/(\[\[[a-z]+:[A-Za-z0-9_-]+\]\])/g);
  return parts.map((p, i) => {
    const m = p.match(/^\[\[([a-z]+:[A-Za-z0-9_-]+)\]\]$/);
    if (!m) return <span key={i}>{p}</span>;
    const idx = citations.findIndex((c) => c.id === m[1]);
    if (idx < 0) return null;
    return (
      <a key={i} href={citations[idx].href} className="mx-0.5 align-super text-[0.7em] text-[var(--brass-text)] underline" aria-label={`Source ${idx + 1}: ${citations[idx].title}`}>
        {idx + 1}
      </a>
    );
  });
}

type SR = { start: () => void; stop: () => void; lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void };

export function GuideChat({
  conversations,
  activeId,
  initialMessages,
  language,
  initialQuestion,
  status,
  isAdmin,
  resources,
}: {
  conversations: { id: string; title: string; updatedAt: string }[];
  activeId: string | null;
  initialMessages: ChatMessage[];
  language: "en" | "hi";
  initialQuestion: string;
  status: GuideStatus;
  isAdmin: boolean;
  resources: { name: string; detail: string; phone: string; alt?: string }[];
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [conversationId, setConversationId] = useState<string | null>(activeId);
  const [text, setText] = useState(initialQuestion);
  const [lang, setLang] = useState<"en" | "hi">(language);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const recognizer = useRef<SR | null>(null);

  useEffect(() => {
    setMessages(initialMessages);
    setConversationId(activeId);
  }, [activeId, initialMessages]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);
  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    setVoiceSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  function listen() {
    const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    if (listening) {
      recognizer.current?.stop();
      return;
    }
    const r = new Ctor();
    r.lang = lang === "hi" ? "hi-IN" : "en-IN";
    r.interimResults = false;
    r.onresult = (e) => setText((t) => `${t}${t ? " " : ""}${e.results[0][0].transcript}`);
    r.onend = () => setListening(false);
    recognizer.current = r;
    setListening(true);
    r.start();
  }

  function send(q: string) {
    const body = q.trim();
    if (!body || pending) return;
    setError(null);
    setText("");
    const temp: ChatMessage = { id: `u-${Date.now()}`, role: "user", content: body, citations: [], cards: [] };
    setMessages((m) => [...m, temp, { id: `p-${Date.now()}`, role: "assistant", content: "", citations: [], cards: [], pending: true }]);
    start(async () => {
      try {
        const reply = await sendGuideMessage({ conversationId, text: body, language: lang });
        setMessages((m) => [
          ...m.filter((x) => !x.pending),
          { id: reply.messageId, role: "assistant", content: reply.content, citations: reply.citations, cards: reply.cards, crisis: Boolean(reply.resources) },
        ]);
        if (!conversationId) {
          setConversationId(reply.conversationId);
          router.replace(`/guide?c=${reply.conversationId}`, { scroll: false });
        }
      } catch {
        setMessages((m) => m.filter((x) => !x.pending));
        setError("Your message couldn't be sent. Please try again in a moment.");
        setText(body);
      }
    });
  }

  const unavailable = !status.available;

  return (
    <div className="mx-auto grid h-[calc(100dvh-3.5rem-var(--tabbar-h)-var(--safe-bottom))] max-w-7xl grid-cols-1 lg:h-[calc(100dvh-4rem)] lg:grid-cols-[17rem_1fr]">
      {/* Conversations */}
      <aside className={`${drawer ? "fixed inset-0 z-50 block bg-[var(--atmo-bg)] p-4" : "hidden"} border-r hairline lg:static lg:block lg:p-4`} aria-label="Conversations">
        <div className="flex items-center justify-between lg:hidden">
          <p className="font-display text-xl">Conversations</p>
          <button type="button" className="btn btn-quiet h-10 w-10 !p-0" onClick={() => setDrawer(false)} aria-label="Close conversations">
            <IconClose />
          </button>
        </div>
        <Link href="/guide" className="btn btn-outline btn-sm mt-4 w-full lg:mt-0" onClick={() => setDrawer(false)}>
          New conversation
        </Link>
        <ul className="mt-4 space-y-0.5 overflow-y-auto">
          {conversations.map((c) => (
            <li key={c.id} className="group flex items-center gap-1">
              <Link
                href={`/guide?c=${c.id}`}
                onClick={() => setDrawer(false)}
                aria-current={c.id === conversationId ? "page" : undefined}
                className={`min-w-0 flex-1 truncate rounded-md px-3 py-2 text-sm ${c.id === conversationId ? "bg-[color-mix(in_oklab,var(--atmo-ink)_7%,transparent)]" : "text-[var(--atmo-muted)] hover:text-[var(--atmo-ink)]"}`}
              >
                {c.title}
              </Link>
              <button
                type="button"
                className="btn btn-quiet h-8 w-8 !p-0 opacity-60 hover:opacity-100"
                aria-label={`Delete conversation ${c.title}`}
                onClick={() => {
                  if (!confirm("Delete this conversation?")) return;
                  start(async () => {
                    await deleteConversation(c.id);
                    if (c.id === conversationId) router.push("/guide");
                  });
                }}
              >
                <IconClose size={14} />
              </button>
            </li>
          ))}
          {conversations.length === 0 && <li className="px-3 py-2 text-sm text-[var(--atmo-muted)]">No conversations yet.</li>}
        </ul>
      </aside>

      {/* Conversation */}
      <section className="flex min-h-0 flex-col" aria-label="Temple Guide conversation">
        <div className="flex items-center justify-between gap-3 border-b hairline px-4 py-2.5">
          <button type="button" className="btn btn-quiet btn-sm lg:hidden" onClick={() => setDrawer(true)}>
            <IconMenu size={18} /> History
          </button>
          <p className="hidden text-sm text-[var(--atmo-muted)] lg:block">Temple Guide answers from reviewed Temple sources and never gives medical advice.</p>
          <div role="group" aria-label="Reply language" className="inline-flex rounded-full border hairline p-0.5 text-xs">
            {(["en", "hi"] as const).map((l) => (
              <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={`rounded-full px-2.5 py-1 ${lang === l ? "bg-[var(--forest)] text-[var(--ivory-50)]" : "text-[var(--atmo-muted)]"}`}>
                {l === "en" ? "English" : "हिन्दी"}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6" aria-live="polite">
          {unavailable && (
            <div className="mx-auto mb-6 max-w-2xl rounded-[var(--radius-md)] border border-dashed border-[var(--line-strong)] px-4 py-3 text-sm">
              <p className="font-medium">The Guide&apos;s AI isn&apos;t switched on yet.</p>
              <p className="mt-1 text-[var(--atmo-muted)]">
                You&apos;ll get an honest notice instead of a made-up answer. Safety responses still work: if you share that you&apos;re in danger, you&apos;ll be shown how to reach help immediately.
              </p>
              {isAdmin && (
                <p className="mt-2 text-[var(--atmo-muted)]">
                  Admin: {status.reason === "missing_credentials" ? `set ${status.missingEnv?.join(" or ")} in the deployment environment` : status.reason === "no_provider" ? "enable a provider" : "turn on the ai_guide flag"} —{" "}
                  <Link href="/admin/ai" className="underline">
                    AI configuration
                  </Link>
                  .
                </p>
              )}
            </div>
          )}

          {messages.length === 0 ? (
            <div className="mx-auto max-w-2xl pt-6 text-center">
              <Mark size={36} className="mx-auto text-[var(--atmo-accent)]" />
              <h1 className="t-title mt-6">What would help right now?</h1>
              <p className="mt-3 text-[var(--atmo-muted)]">Ask about a practice or tradition, or simply say how you are.</p>
              <ul className="mt-8 grid gap-2 sm:grid-cols-2">
                {SUGGESTIONS.map((s) => (
                  <li key={s}>
                    <button type="button" onClick={() => send(s)} className="surface w-full px-4 py-3 text-left text-sm hover:border-[var(--atmo-accent)]">
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <ol className="mx-auto max-w-2xl space-y-6">
              {messages.map((m) => (
                <li key={m.id} className={m.role === "user" ? "flex justify-end" : ""}>
                  {m.role === "user" ? (
                    <p className="max-w-[85%] rounded-[1.25rem] rounded-br-md bg-[var(--forest)] px-4 py-2.5 text-[0.98rem] text-[var(--ivory-50)]">{m.content}</p>
                  ) : m.pending ? (
                    <p className="flex items-center gap-2 text-sm text-[var(--atmo-muted)]" role="status">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--brass)]" /> Considering…
                    </p>
                  ) : (
                    <div className="max-w-[95%]">
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--atmo-muted)]">Temple Guide</p>
                      <div className="whitespace-pre-wrap font-display text-[1.12rem] leading-relaxed">{withCitations(m.content, m.citations)}</div>
                      {m.crisis && (
                        <ul className="mt-4 space-y-2">
                          {resources.map((r) => (
                            <li key={r.phone} className="rounded-[var(--radius-md)] border border-[color-mix(in_oklab,var(--earth)_50%,transparent)] px-4 py-3">
                              <p className="font-semibold">{r.name}</p>
                              <p className="text-sm text-[var(--atmo-muted)]">{r.detail}</p>
                              <a href={`tel:${r.phone}`} className="mt-1 inline-block text-lg font-semibold underline">
                                Call {r.phone}
                              </a>
                              {r.alt && <span className="ml-2 text-sm text-[var(--atmo-muted)]">or {r.alt}</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                      {m.cards.length > 0 && (
                        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                          {m.cards.map((c) => (
                            <li key={`${c.type}-${c.id}`}>
                              <Link href={c.href} className="surface flex items-center justify-between gap-3 px-4 py-3 hover:border-[var(--atmo-accent)]">
                                <span className="min-w-0">
                                  <span className="block text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-[var(--atmo-muted)]">{c.type}</span>
                                  <span className="block truncate font-display text-lg">{c.title}</span>
                                  <span className="block truncate text-xs text-[var(--atmo-muted)]">{c.subtitle}</span>
                                </span>
                                <IconArrow size={16} />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                      {m.citations.length > 0 && (
                        <ol className="mt-4 space-y-1 border-t hairline pt-3 text-xs text-[var(--atmo-muted)]">
                          {m.citations.map((c, i) => (
                            <li key={c.id}>
                              {i + 1}.{" "}
                              <Link href={c.href} className="underline">
                                {c.title}
                              </Link>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
          className="border-t hairline px-4 pb-4 pt-3"
        >
          {error && (
            <p role="alert" className="mx-auto mb-2 max-w-2xl text-sm text-[var(--danger)]">
              {error}
            </p>
          )}
          <div className="mx-auto flex max-w-2xl items-end gap-2">
            <label htmlFor="guide-input" className="sr-only">
              Message Temple Guide
            </label>
            <textarea
              id="guide-input"
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(text);
                }
              }}
              maxLength={2000}
              placeholder={lang === "hi" ? "अपना प्रश्न लिखें…" : "Ask, or say how you are…"}
              className="field max-h-40 min-h-[2.9rem] resize-none !py-2.5"
            />
            {voiceSupported && (
              <button type="button" onClick={listen} aria-pressed={listening} className="btn btn-outline h-[2.9rem] w-[2.9rem] shrink-0 !p-0" aria-label={listening ? "Stop dictation" : "Dictate"}>
                <span className={`h-3 w-3 rounded-full ${listening ? "animate-pulse bg-[var(--earth)]" : "bg-[var(--atmo-muted)]"}`} />
              </button>
            )}
            <button type="submit" disabled={pending || !text.trim()} className="btn btn-primary h-[2.9rem] shrink-0">
              Send
            </button>
          </div>
          <p className="mx-auto mt-2 max-w-2xl text-[0.7rem] text-[var(--atmo-muted)]">Not medical advice. In an emergency in India call 112 · Tele-MANAS 14416.</p>
        </form>
      </section>
    </div>
  );
}
