// Quien organiza ve los cursos y el detalle de cada uno.
import {useEffect, useState} from "react";
import {Link, useNavigate, useParams} from "react-router";
import {courseWhen, peopleNeeded, splitCourses, type Course} from "./lib/courses";
import {deleteCourse, loadCourses} from "./lib/supabase";
import {today} from "./lib/week";
import {primary, quiet, secondary} from "./ui";

const link = "inline-flex items-center justify-center";
const people = (n: number) => n === 1 ? "1 persona" : `${n} personas`;

export function useCourses() {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadCourses>> | "error">();
  useEffect(() => {
    let live = true;
    loadCourses().then(d => live && setData(d), () => live && setData("error"));
    return () => { live = false };
  }, []);
  return data;
}

function Card({course}: {course: Course}) {
  return (
    <li>
      <Link to={`/cursos/${course.id}`} className="grid gap-1 rounded-2xl bg-soft p-4 transition duration-150 hover:bg-raise active:scale-[.98]">
        <h3 className="font-display text-2xl font-extrabold leading-tight wrap-anywhere">{course.name}</h3>
        <span>{courseWhen(course)}</span>
        <span className="text-sm text-mut wrap-anywhere">{course.place}, {people(peopleNeeded(course.needs))}</span>
      </Link>
    </li>);
}

export function Courses() {
  const data = useCourses();
  const [showPast, setShowPast] = useState(false);
  const {next, past} = splitCourses(data && data !== "error" ? data.courses : [], today());
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-4xl font-extrabold leading-none">Cursos</h2>
        <Link to="/cursos/nuevo" className={`${primary} ${link}`}>Nuevo curso</Link>
      </div>
      {data === undefined && <p className="text-mut">Cargando…</p>}
      {data === "error" && <p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p>}
      {data && data !== "error" && <>
        {next.length ? <ul className="grid gap-3">{next.map(c => <Card key={c.id} course={c} />)}</ul> : <p className="text-mut">No hay cursos próximos.</p>}
        {past.length > 0 && (
          <button type="button" aria-expanded={showPast} className={`${quiet} justify-self-center`} onClick={() => setShowPast(!showPast)}>
            {showPast ? "Ocultar anteriores" : "Ver anteriores"}
          </button>)}
        {showPast && <ul className="grid gap-3" aria-label="Anteriores">{past.map(c => <Card key={c.id} course={c} />)}</ul>}
      </>}
    </div>);
}

export function CoursePage() {
  const {id} = useParams();
  const data = useCourses();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (data === undefined) return <p className="text-mut">Cargando…</p>;
  if (data === "error") return <p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p>;
  const course = data.courses.find(c => c.id === id);
  if (!course) return <p>Ese curso no existe.</p>;

  async function remove() {
    if (!confirm) return setConfirm(true);
    setBusy(true);
    setFailed(false);
    try {
      await deleteCourse(course!.id);
      navigate("/cursos", {replace: true});
    } catch {
      setFailed(true);
      setBusy(false);
      setConfirm(false);
    }
  }

  return (
    <div className="grid gap-4">
      <div className="grid gap-1">
        <h2 className="font-display text-4xl font-extrabold leading-none wrap-anywhere">{course.name}</h2>
        <p>{courseWhen(course)}</p>
        <p className="text-mut wrap-anywhere">{course.place}</p>
      </div>
      <ul className="divide-y divide-raise rounded-2xl bg-soft px-4">
        {course.needs.map(n => (
          <li key={n.roleId} className="flex min-h-14 items-center justify-between gap-3 py-2">
            <span className="min-w-0 wrap-anywhere">{n.role}</span>
            <span className="shrink-0 text-mut">{people(n.count)}</span>
          </li>))}
      </ul>
      <Link to={`/cursos/${course.id}/editar`} className={`${secondary} ${link}`}>Editar curso</Link>
      <button type="button" className={`${quiet} justify-self-center`} disabled={busy} onClick={remove}>
        {busy ? "Borrando…" : confirm ? "Sí, borrar el curso" : "Borrar curso"}
      </button>
      {failed && <p role="alert" className="text-flame">No se pudo borrar. Intenta de nuevo.</p>}
    </div>);
}
