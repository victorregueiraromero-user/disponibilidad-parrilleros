// Quien organiza ve los cursos y arma el equipo de cada uno.
import {useEffect, useState} from "react";
import {Link, useNavigate, useParams} from "react-router";
import {courseAlerts, leadName, missing, type Plan} from "./lib/assign";
import {courseDetails, courseWhen, peopleNeeded, splitCourses, type Course} from "./lib/courses";
import {Staff} from "./Staff";
import {deleteCourse, loadPlan} from "./lib/supabase";
import {today} from "./lib/week";
import {danger, primary, quiet, secondary} from "./ui";

const link = "inline-flex items-center justify-center";
const list = "grid gap-3 lg:grid-cols-2 xl:grid-cols-3";
const people = (n: number) => n === 1 ? "1 persona" : `${n} personas`;

// load tiene que ser siempre la misma función.
export function useData<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | "error">();
  useEffect(() => {
    let live = true;
    load().then(d => live && setData(d), () => live && setData("error"));
    return () => { live = false };
  }, [load]);
  return [data, setData] as const;
}

function Card({plan, course}: {plan: Plan; course: Course}) {
  const upcoming = course.date >= today(), left = missing(plan, course), alerts = courseAlerts(plan, course, today());
  const details = courseDetails(course), lead = leadName(plan, course);
  return (
    <li>
      <Link to={`/cursos/${course.id}`} className="grid h-full content-start gap-1 rounded-2xl bg-soft p-4 transition duration-150 hover:bg-raise active:scale-[.98]">
        <h3 className="font-display text-2xl font-extrabold leading-tight wrap-anywhere">{course.name}</h3>
        <span>{courseWhen(course)}</span>
        <span className="text-sm text-mut wrap-anywhere">{course.place}, {people(peopleNeeded(course.needs))}</span>
        {details && <span className="text-sm text-mut wrap-anywhere">{details}</span>}
        {lead && <span className="text-sm wrap-anywhere">MP: {lead}</span>}
        {upcoming && left > 0 && <span className="text-sm font-semibold">{left === 1 ? "Falta 1" : `Faltan ${left}`}</span>}
        {alerts.length > 0 && <span className="text-sm font-semibold text-flame">{alerts.join(", ")}</span>}
      </Link>
    </li>);
}

export function Courses() {
  const [data] = useData(loadPlan);
  const [showPast, setShowPast] = useState(false);
  const {next, past} = splitCourses(data && data !== "error" ? data.courses : [], today());
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-4xl font-extrabold leading-none">Cursos</h2>
        <div className="flex gap-2">
          <Link to="/cursos/exportar" className={`${secondary} ${link}`}>Exportar</Link>
          <Link to="/cursos/nuevo" className={`${primary} ${link}`}>Nuevo<span className="max-sm:sr-only">&nbsp;curso</span></Link>
        </div>
      </div>
      {data === undefined && <p className="text-mut">Cargando…</p>}
      {data === "error" && <p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p>}
      {data && data !== "error" && <>
        {next.length ? <ul className={list}>{next.map(c => <Card plan={data} key={c.id} course={c} />)}</ul> : <p className="text-mut">No hay cursos próximos.</p>}
        {past.length > 0 && (
          <button type="button" aria-expanded={showPast} className={`${quiet} justify-self-center`} onClick={() => setShowPast(!showPast)}>
            {showPast ? "Ocultar anteriores" : "Ver anteriores"}
          </button>)}
        {showPast && <ul className={list} aria-label="Anteriores">{past.map(c => <Card plan={data} key={c.id} course={c} />)}</ul>}
      </>}
    </div>);
}

export function CoursePage() {
  const {id} = useParams();
  const [data, setData] = useData(loadPlan);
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
        {courseDetails(course) && <p className="text-mut wrap-anywhere">{courseDetails(course)}</p>}
      </div>
      <ul className="grid gap-3 lg:grid-cols-2 lg:items-start">
        {course.needs.map(n => <Staff key={n.roleId} plan={data} course={course} need={n} onPlan={setData} />)}
      </ul>
      <div className="grid gap-3 lg:flex">
        <Link to={`/cursos/${course.id}/editar`} className={`${secondary} ${link}`}>Editar curso</Link>
        <Link to={`/cursos/exportar/${course.date}`} className={`${secondary} ${link}`}>Exportar</Link>
        <button type="button" className={danger} disabled={busy} onClick={remove}>
          {busy ? "Borrando…" : confirm ? "Sí, borrar el curso" : "Borrar curso"}
        </button>
      </div>
      {failed && <p role="alert" className="text-flame">No se pudo borrar. Intenta de nuevo.</p>}
    </div>);
}
