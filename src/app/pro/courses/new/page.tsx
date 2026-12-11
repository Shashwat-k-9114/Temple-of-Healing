import { createCourse } from "@/lib/actions/academy";
import { requireExpert } from "../../lib";
import { CourseFields } from "../course-fields";

export const metadata = { title: "New course" };

export default async function NewCourse() {
  await requireExpert();
  return (
    <div className="max-w-2xl">
      <p className="t-eyebrow">Courses</p>
      <h1 className="t-title mt-2">New course</h1>
      <form action={createCourse} className="mt-8 space-y-5"><CourseFields /><button type="submit" className="btn btn-primary">Create course</button></form>
    </div>
  );
}
