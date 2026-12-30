// Un evento: sus datos, el contacto de la compañía y su equipo.
import {useState} from "react";
import {Link, useLocation, useNavigate, useParams} from "react-router";
import {courseAlerts, isShort, leadName, missing, type Plan} from "./lib/assign";
import {arrival, courseDetails, courseWhen, isLead, peopleNeeded, type Course, type State} from "./lib/courses";
import {missingText} from "./lib/export";
import {deleteCourse, loadPlan, setState} from "./lib/supabase";
import {edgeTime, mondayOf, today} from "./lib/week";
import {Back} from "./Back";
import {Crew, Lead} from "./Staff";
import {danger, link, primary, secondary} from "./ui";
import {useData} from "./useData";

export type FullPlan = Awaited<ReturnType<typeof loadPlan>>;

export const Status = ({value}: {value: State}) =>
  <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs ${value === "Confirmado" ? "border-go-hi text-go-hi" : value === "Tentativo" ? "border-dashed border-ember text-ember" : "border-edge text-mut"}`}>{value}</span>;

export function EventCard({plan, course}: {plan: Plan; course: Course}) {
  const left = missing(plan, course), total = peopleNeeded(course.needs), alerts = courseAlerts(plan, course, today()), lead = leadName(plan, course);
  const possible = !course.needs.find(n => isLead(n.role))?.confirmed;
  return (
    <li>
      <Link to={`/eventos/${course.id}`} className={`grid gap-1 rounded-2xl bg-soft p-4 transition duration-150 hover:bg-raise active:scale-[.98] ${course.status === "Cancelado" ? "text-mut" : ""}`}>
        <span className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 font-display text-2xl font-extrabold leading-tight wrap-anywhere">{course.name}</h3>
          <Status value={course.status} />
        </span>
        <span>{edgeTime(course.from_edge)} a {edgeTime(course.to_edge)}{course.pax ? `, ${course.pax} pax` : ""}</span>
        <span className="text-sm text-mut wrap-anywhere">{course.place}</span>
        {lead && <span className="text-sm wrap-anywhere">MP: {lead}{possible && " (posible)"}</span>}
        {course.status === "Confirmado" && total > 0 && <span className={`text-sm font-semibold ${!left ? "text-go-hi" : isShort(plan, course, today()) ? "text-ember" : ""}`}>{left ? `Falta personal, ${total - left} de ${total}` : "Personal completo"}</span>}
        {alerts.length > 0 && <span className="text-sm font-semibold text-flame">{alerts.join(", ")}</span>}
      </Link>
    </li>);
}

export function Team({plan, course, onPlan}: {plan: FullPlan; course: Course; onPlan: (plan: FullPlan) => void}) {
  const changed = (p: FullPlan) => {
    onPlan(p);
    window.dispatchEvent(new CustomEvent("equipo", {detail: p}));
  };
  const needs = [...course.needs].sort((a, b) => Number(isLead(b.role)) - Number(isLead(a.role)));
  return (
    <ul className="grid gap-3">
      {needs.map(n => {
        const Part = isLead(n.role) ? Lead : Crew;
        return <Part key={n.roleId} plan={plan} course={course} need={n} onPlan={changed} />;
      })}
    </ul>);
}

export function EventPage() {
  const {id} = useParams();
  const [data, setData] = useData(loadPlan);
  const navigate = useNavigate(), week = useLocation().state?.from === "semana";
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (data === undefined) return <p className="text-mut">Cargando…</p>;
  if (data === "error") return <p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p>;
  const course = data.courses.find(c => c.id === id);
  if (!course) return <p>Ese evento no existe.</p>;
  const plan = data, edit = `/eventos/${course.id}/editar`;

  async function run(action: () => Promise<void>, failed: string) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError(failed);
      setConfirm(false);
    }
    setBusy(false);
  }
  const cancel = () => run(async () => {
    await setState(course.id, "Cancelado");
    setData({...plan, courses: plan.courses.map(c => c.id === course.id ? {...c, status: "Cancelado"} : c)});
  }, "No se pudo cancelar. Intenta de nuevo.");
  const remove = () => confirm ? run(async () => {
    await deleteCourse(course.id);
    navigate(`/?dia=${course.date}`, {replace: true});
  }, "No se pudo borrar. Intenta de nuevo.") : setConfirm(true);

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-8">
      <div className="grid gap-4">
        <Back to={week ? `/semana/${mondayOf(course.date)}` : `/?dia=${course.date}`}>{week ? "Semana" : "Calendario"}</Back>
        <div className="grid justify-items-start gap-1">
          <Status value={course.status} />
          <h2 className="font-display text-4xl font-extrabold leading-none wrap-anywhere">{course.name}</h2>
          <p>{courseWhen(course)}</p>
          {course.arrive_before > 0 && <p>Llegada {edgeTime(arrival(course))}</p>}
          <p className="text-mut wrap-anywhere">{course.place}</p>
          {courseDetails(course) && <p className="text-mut wrap-anywhere">{courseDetails(course)}</p>}
        </div>
        {(course.contact || course.contact_phone) && (
          <div className="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-soft px-4 py-2">
            <span className="grid min-w-0"><span className="text-sm text-mut">Contacto</span><span className="wrap-anywhere">{course.contact ?? "Compañía"}</span></span>
            {course.contact_phone && <Phone number={course.contact_phone} />}
          </div>)}
        <div className="grid grid-cols-2 gap-3">
          {course.status !== "Confirmado" && <Link to={`${edit}?estado=Confirmado`} className={`${primary} ${link} col-span-2`}>{course.status === "Tentativo" ? "Confirmar evento" : "Reactivar evento"}</Link>}
          <Link to={edit} className={`${secondary} ${link}`}>Editar</Link>
          <Link to={`/eventos/nuevo?de=${course.id}`} className={`${secondary} ${link}`}>Duplicar</Link>
          {course.status !== "Cancelado" && <button type="button" className={secondary} disabled={busy} onClick={cancel}>Cancelar evento</button>}
          <button type="button" className={`${danger} ${course.status === "Cancelado" ? "col-span-2" : ""}`} disabled={busy} onClick={remove}>{confirm ? "Sí, borrar" : "Borrar evento"}</button>
        </div>
        {error && <p role="alert" className="text-flame">{error}</p>}
      </div>
      {course.status !== "Cancelado" && <div className="grid gap-2">
        {course.status === "Confirmado" && missing(plan, course) > 0 && <p role="status" className={`font-semibold ${isShort(plan, course, today()) ? "text-ember" : ""}`}>Falta personal. {missingText(missing(plan, course))}.</p>}
        <Team plan={plan} course={course} onPlan={setData} />
      </div>}
    </div>);
}

export const Phone = ({number}: {number: string}) =>
  <a href={`tel:${number.replace(/[^+\d]/g, "")}`} className="inline-flex min-h-11 shrink-0 items-center underline underline-offset-4">{number}</a>;
