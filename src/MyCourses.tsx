// En Inicio: los próximos cursos a los que va la persona. Se ven los 3 primeros para no alejar la grilla.
import {useState} from "react";
import {courseWhen, type MyCourse} from "./lib/courses";
import {quiet} from "./ui";

const FIRST = 3;

export function MyCourses({courses}: {courses: MyCourse[]}) {
  const [all, setAll] = useState(false);
  if (!courses.length) return null;
  return (
    <section aria-labelledby="tus-cursos" className="grid gap-2">
      <h3 id="tus-cursos" className="font-display text-2xl font-bold">Tus cursos</h3>
      <ul className="divide-y divide-raise rounded-2xl bg-soft px-4 lg:grid lg:grid-cols-3 lg:gap-x-6 lg:divide-y-0">
        {(all ? courses : courses.slice(0, FIRST)).map(c => (
          <li key={c.id} className="grid gap-0.5 py-3">
            <span className="font-semibold">{courseWhen(c)}</span>
            <span className="wrap-anywhere">{c.name}</span>
            <span className="text-sm text-mut wrap-anywhere">{c.role} en {c.place}</span>
            {c.uniform && <span className="text-sm">Uniforme {c.uniform.toLowerCase()}</span>}
          </li>))}
      </ul>
      {courses.length > FIRST && (
        <button type="button" aria-expanded={all} className={`${quiet} justify-self-center`} onClick={() => setAll(!all)}>
          {all ? "Ver menos" : `Ver los ${courses.length}`}
        </button>)}
    </section>);
}
