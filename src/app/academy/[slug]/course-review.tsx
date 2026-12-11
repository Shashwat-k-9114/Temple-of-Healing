"use client";

import { useState, useTransition } from "react";
import { reviewCourseAsLearner } from "@/lib/actions/academy";

export function CourseReview({ courseId }: { courseId: string }) {
  const [rating, setRating] = useState(0);
  const [pending, start] = useTransition();
  return (
    <form action={(fd) => start(() => reviewCourseAsLearner(fd))} className="surface space-y-3 p-5">
      <p className="font-medium">Review this course</p>
      <input type="hidden" name="courseId" value={courseId} />
      <input type="hidden" name="rating" value={rating} />
      <div role="radiogroup" aria-label="Rating" className="flex gap-1">{[1, 2, 3, 4, 5].map((v) => <button key={v} type="button" role="radio" aria-checked={rating === v} aria-label={`${v} of 5`} onClick={() => setRating(v)} className={`h-10 w-10 rounded-full border ${rating >= v ? "border-[var(--brass)] text-[var(--brass-text)]" : "hairline"}`}>★</button>)}</div>
      <textarea name="body" aria-label="Review" maxLength={2000} className="field !min-h-20" />
      <button type="submit" disabled={!rating || pending} className="btn btn-primary btn-sm">Submit</button>
    </form>
  );
}
