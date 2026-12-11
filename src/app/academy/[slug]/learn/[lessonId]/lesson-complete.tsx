"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { completeLesson } from "@/lib/actions/academy";

export function LessonComplete({ lessonId, done, quiz, nextHref }: { lessonId: string; done: boolean; quiz: { q: string; options: string[] }[] | null; nextHref: string }) {
  const [pending, start] = useTransition();
  const [answers, setAnswers] = useState<number[]>(quiz ? quiz.map(() => -1) : []);
  const [result, setResult] = useState<{ passed: boolean; score: number | null; certificate?: string | null; completedCourse?: boolean } | null>(done ? { passed: true, score: null } : null);
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      {quiz && !result?.passed && (
        <ol className="space-y-6">
          {quiz.map((q, i) => (
            <li key={i}>
              <fieldset>
                <legend className="font-medium">{i + 1}. {q.q}</legend>
                <div className="mt-2 space-y-1.5">
                  {q.options.map((o, j) => (
                    <label key={j} className="flex items-center gap-3"><input type="radio" name={`q${i}`} checked={answers[i] === j} onChange={() => setAnswers((a) => a.map((x, k) => (k === i ? j : x)))} className="h-4 w-4 accent-[var(--forest)]" />{o}</label>
                  ))}
                </div>
              </fieldset>
            </li>
          ))}
        </ol>
      )}
      {result?.passed ? (
        <div role="status">
          <p className="font-medium">{result.score != null ? `Passed — ${result.score}%.` : "Lesson complete."}</p>
          {result.completedCourse && <p className="mt-2">You&apos;ve completed the course. {result.certificate && <Link href={`/academy/certificate/${result.certificate}`} className="underline">View your certificate</Link>}</p>}
          <Link href={nextHref} className="btn btn-primary mt-4">Continue</Link>
        </div>
      ) : (
        <>
          {result && !result.passed && <p role="status" className="mb-3 text-sm">You scored {result.score}%. You need 70% — review and try again.</p>}
          {error && <p role="alert" className="mb-3 text-sm text-[var(--danger)]">{error}</p>}
          <button
            type="button"
            className="btn btn-primary mt-6"
            disabled={pending || (quiz ? answers.includes(-1) : false)}
            onClick={() => start(async () => { try { setResult(await completeLesson({ lessonId, answers: quiz ? answers : undefined })); } catch (e) { setError((e as Error).message); } })}
          >
            {quiz ? "Check answers" : "Mark complete"}
          </button>
        </>
      )}
    </div>
  );
}
