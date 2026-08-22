interface Faq {
  question: string;
  answer: string;
}

/**
 * Native <details>/<summary> accordion: content is server-rendered and present
 * in the initial HTML (readable by crawlers and screen readers even with JS
 * disabled), while the expand/collapse interaction and keyboard handling come
 * from the browser for free — no client-side JS required.
 */
export function FaqAccordion({ faqs }: { faqs: Faq[] }) {
  return (
    <div className="mt-3 divide-y divide-[var(--color-line)] rounded-lg border border-[var(--color-line)]">
      {faqs.map((faq, i) => (
        <details key={i} className="group p-4 open:pb-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-ink-900 marker:content-none">
            <span>{faq.question}</span>
            <span aria-hidden="true" className="shrink-0 text-brass-500 transition-transform group-open:rotate-45">
              +
            </span>
          </summary>
          <p className="mt-3 leading-relaxed text-ink-500">{faq.answer}</p>
        </details>
      ))}
    </div>
  );
}
