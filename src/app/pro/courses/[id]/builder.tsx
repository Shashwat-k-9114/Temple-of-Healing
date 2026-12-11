"use client";

import { useState, useTransition } from "react";
import { addModule, addLesson, submitCourse } from "@/lib/actions/academy";

export function ModuleAdder({ courseId }: { courseId: string }) {
  const [title, setTitle] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="flex max-w-md gap-2">
      <label htmlFor="module-title" className="sr-only">Module title</label>
      <input id="module-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New module title" className="field" />
      <button type="button" className="btn btn-outline" disabled={pending || title.length < 2} onClick={() => start(async () => { await addModule(courseId, title); setTitle(""); })}>Add module</button>
    </div>
  );
}

export function LessonAdder({ moduleId }: { moduleId: string }) {
  const [kind, setKind] = useState("reading");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <form action={(fd) => start(async () => { try { await addLesson(fd); setMsg("Lesson added."); } catch (e) { setMsg((e as Error).message); } })} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="moduleId" value={moduleId} />
      <div><label className="label" htmlFor={`lt-${moduleId}`}>Title</label><input id={`lt-${moduleId}`} name="title" required className="field" /></div>
      <div><label className="label" htmlFor={`lk-${moduleId}`}>Type</label><select id={`lk-${moduleId}`} name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className="field"><option value="reading">Reading</option><option value="video">Video (link)</option><option value="audio">Audio (link)</option><option value="practice">Sanctuary practice</option><option value="quiz">Quiz</option><option value="assignment">Assignment</option></select></div>
      {["reading", "assignment", "video", "audio"].includes(kind) && <div className="sm:col-span-2"><label className="label" htmlFor={`lb-${moduleId}`}>Content (markdown)</label><textarea id={`lb-${moduleId}`} name="body" className="field" /></div>}
      {["video", "audio"].includes(kind) && <div className="sm:col-span-2"><label className="label" htmlFor={`lm-${moduleId}`}>Media link (https)</label><input id={`lm-${moduleId}`} name="mediaUrl" type="url" className="field" /></div>}
      {kind === "practice" && <div><label className="label" htmlFor={`lp-${moduleId}`}>Practice slug</label><input id={`lp-${moduleId}`} name="practiceSlug" placeholder="e.g. box-breath" className="field" /></div>}
      {kind === "quiz" && <div className="sm:col-span-2"><label className="label" htmlFor={`lq-${moduleId}`}>Questions</label><textarea id={`lq-${moduleId}`} name="quiz" rows={7} className="field font-mono text-sm" placeholder={"What should you do if you feel light-headed?\nKeep going\n*Return to normal breathing\nHold your breath\n\nNext question…"} /><p className="hint">Blank line between questions; first line is the question; mark the correct option with *.</p></div>}
      <div><label className="label" htmlFor={`ld-${moduleId}`}>Minutes</label><input id={`ld-${moduleId}`} name="durationMin" type="number" min={1} defaultValue={5} className="field" /></div>
      <div className="flex items-end gap-3 sm:col-span-2"><button type="submit" className="btn btn-primary btn-sm" disabled={pending}>Add lesson</button>{msg && <span role="status" className="text-sm">{msg}</span>}</div>
    </form>
  );
}

export function SubmitCourse({ courseId }: { courseId: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return <div className="flex items-center gap-3"><button type="button" className="btn btn-primary" disabled={pending} onClick={() => start(async () => { try { await submitCourse(courseId); setMsg("Submitted for review."); } catch (e) { setMsg((e as Error).message); } })}>Submit for review</button>{msg && <span role="status" className="text-sm">{msg}</span>}</div>;
}
